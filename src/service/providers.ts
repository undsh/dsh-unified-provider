import type { Context } from '@deepseek-ai/cordis'
import type { CredentialInfo, CredentialRef } from '@deepseek-ai/dsh-credentials'
import type { LlmConfigurableProvider, LlmModelInfo } from '@deepseek-ai/dsh-llm'
import type { PiAiModelProfile, PiAiProviderProfile } from '@deepseek-ai/dsh-llm-pi-ai'
import type { CatalogModel, CatalogProvider, ProviderConfigState, ProviderState, UnifiedProviderState } from '../types/provider'
import type { ClientStateView, CredentialStateView, ProviderCheckResult, ProviderConfigPatch, ProviderFetchResult } from './providers.types'
import { isDeepStrictEqual } from 'node:util'
import { getServerContext } from 'dsh-h3/utils'
import { catalogModels, catalogProviderIds, providerOf } from '../catalog/snapshot'
import { defaultBaseURL, protocolForProvider, providerRequiresApiKey, providerSupportsChat } from '../lib/lobehub-adapters'
import {
  buildChatProfile,
  chatDirectoryEntries,
  providerAiProtocol,
  readPiAiProfiles,
  removePiAiProfile,
  writePiAiProfile,
} from '../lib/pi-ai-profiles'
import { server } from '../server/index'
import { defaultApiKeyRef, providerRouteKey, UnifiedStateStore } from '../storage/state-store'
import { resolveUnifiedProviderStatePath } from '../utils/paths'
import { providerModels } from '../utils/provider-models'
import { defineService } from '../utils/service'

interface ImportedRoute {
  profile: PiAiProviderProfile
  resolvedModelIds: Set<string>
  models: Map<string, LlmModelInfo>
}

const apiKeyRefName = /^[A-Za-z_]\w*$/u

function asCredentialRef(value: string): CredentialRef {
  if (!apiKeyRefName.test(value))
    throw new Error(`无效的凭据引用：${value}`)
  return value as CredentialRef
}

function profileModels(profile: PiAiProviderProfile): Map<string, PiAiModelProfile> {
  return new Map((profile.models ?? []).map(model => [model.id, model]))
}

function modelCardFromInfo(providerId: string, info: LlmModelInfo, profileModel?: PiAiModelProfile): CatalogModel {
  const abilities: Record<string, boolean> = {}
  if (info.inputModalities?.includes('image'))
    abilities.vision = true
  return {
    id: info.id,
    providerId,
    type: 'chat',
    displayName: info.name || profileModel?.name || info.id,
    ...(info.description === undefined ? {} : { description: info.description }),
    ...(profileModel?.contextWindow === undefined ? {} : { contextWindowTokens: profileModel.contextWindow }),
    ...(profileModel?.maxTokens === undefined ? {} : { maxOutput: profileModel.maxTokens }),
    ...(Object.keys(abilities).length > 0 ? { abilities } : {}),
    enabled: true,
  } as CatalogModel
}

function providerIdForImportedRoute(routeKey: string): string | undefined {
  if (providerOf(routeKey) !== undefined)
    return routeKey
  if (routeKey.startsWith('lobe-') && providerOf(routeKey.slice(5)) !== undefined)
    return routeKey.slice(5)
  return undefined
}

function comparableProvider(provider: ProviderState | undefined): unknown {
  if (provider === undefined)
    return undefined
  const { updatedAt: _updatedAt, ...rest } = provider
  return rest
}

function applyProfileModel(base: CatalogModel, profileModel: PiAiModelProfile): CatalogModel {
  const next: CatalogModel = { ...base }
  if (profileModel.name !== undefined)
    next.displayName = profileModel.name
  if (profileModel.contextWindow !== undefined)
    next.contextWindowTokens = profileModel.contextWindow
  if (profileModel.maxTokens !== undefined)
    next.maxOutput = profileModel.maxTokens
  if (profileModel.input !== undefined)
    next.abilities = { ...(base.abilities ?? {}), vision: profileModel.input.includes('image') }
  return next
}

function mergeProfiles(existing: PiAiProviderProfile | undefined, desired: PiAiProviderProfile): PiAiProviderProfile {
  if (existing === undefined)
    return desired
  const existingModels = new Map((existing.models ?? []).map(model => [model.id, model]))
  return {
    ...existing,
    ...desired,
    models: desired.models?.map(model => ({ ...(existingModels.get(model.id) ?? {}), ...model })),
  }
}

class ProviderRuntime {
  private readonly store: UnifiedStateStore
  private directoryHandle: { (): void, replace: (entries: readonly LlmConfigurableProvider[]) => void } | undefined
  private directoryEntries: LlmConfigurableProvider[] = []
  private startup: Promise<void> | undefined
  private disposed = false
  private offSettings: (() => void) | undefined
  private reconcileQueue: Promise<void> = Promise.resolve()
  private knownProfileRoutes = new Set<string>()

  constructor(private readonly ctx: Context, statePath: string) {
    this.store = new UnifiedStateStore(statePath)
  }

  start(): Promise<void> {
    if (this.startup === undefined) {
      this.startup = this.initialize().catch((error: unknown) => {
        throw error
      })
    }
    return this.startup
  }

  async dispose(): Promise<void> {
    this.disposed = true
    this.offSettings?.()
    this.offSettings = undefined
    this.directoryHandle?.()
    this.directoryHandle = undefined
  }

  private async initialize(): Promise<void> {
    await this.store.load()
    await this.importOfficialProfiles()
    this.installDirectory()
    this.knownProfileRoutes = new Set(Object.keys(readPiAiProfiles(this.ctx).profiles))
    this.offSettings = this.ctx.on('settings/document-updated', (ns) => {
      if (ns === 'llm-pi-ai')
        this.scheduleReconcile()
    })
  }

  private scheduleReconcile(): void {
    this.reconcileQueue = this.reconcileQueue
      .then(() => this.reconcileOfficialProfiles())
      .catch((error: unknown) => {
        this.ctx.logger?.warn?.(`[dsh-unified-provider] 同步 DSH 模型配置失败：${error instanceof Error ? error.message : String(error)}`)
      })
  }

  private routeOwners(state: UnifiedProviderState): Map<string, string> {
    const owners = new Map<string, string>()
    for (const [providerId, providerState] of Object.entries(state.providers))
      owners.set(providerRouteKey(providerId, providerState), providerId)
    for (const imported of Object.values(state.importedProfiles))
      owners.set(imported.routeKey, imported.providerId)
    return owners
  }

  private installDirectory(): void {
    if (this.directoryHandle !== undefined || this.disposed)
      return
    const current = this.store.current
    const existing = new Set(this.ctx.llm.listConfigurableProviders().map(entry => entry.provider))
    const allEntries = chatDirectoryEntries(id => providerRouteKey(id, current.providers[id]))
    const entries = allEntries.filter(entry => !existing.has(entry.provider))
    if (entries.length === 0)
      return
    this.directoryHandle = this.ctx.llm.registerConfigurableProviders(entries)
    this.directoryEntries = allEntries
  }

  private refreshDirectory(): void {
    if (this.directoryHandle === undefined)
      return
    const current = this.store.current
    const existing = new Set(this.ctx.llm.listConfigurableProviders().map(entry => entry.provider))
    const entries = chatDirectoryEntries(id => providerRouteKey(id, current.providers[id]))
      .filter(entry => !existing.has(entry.provider) || this.directoryEntries.some(existingEntry => existingEntry.provider === entry.provider))
    this.directoryEntries = entries
    this.directoryHandle.replace(entries)
  }

  private async importOfficialProfiles(): Promise<void> {
    const { profiles } = readPiAiProfiles(this.ctx)
    const state = this.store.current
    const owners = this.routeOwners(state)
    const pendingRoutes = Object.keys(profiles).filter(routeKey => state.importedProfiles[routeKey] === undefined && !owners.has(routeKey))
    if (pendingRoutes.length === 0)
      return
    const imported: Record<string, ImportedRoute> = {}
    for (const routeKey of pendingRoutes) {
      const profile = profiles[routeKey]!
      const resolved: LlmModelInfo[] = []
      try {
        resolved.push(...await this.ctx.llm.listModels(routeKey))
      }
      catch {
        // A dormant route without a usable profile has no resolved list; profile.models below is still enough.
      }
      imported[routeKey] = {
        profile,
        resolvedModelIds: new Set(resolved.map(model => model.id)),
        models: new Map(resolved.map(model => [model.id, model])),
      }
    }
    await this.store.transact((draft) => {
      const now = new Date().toISOString()
      for (const [routeKey, importedRoute] of Object.entries(imported)) {
        const profile = importedRoute.profile
        const providerId = providerIdForImportedRoute(routeKey)
        const profileById = profileModels(profile)
        const ids = new Set(importedRoute.resolvedModelIds)
        if (ids.size === 0) {
          for (const id of profileById.keys())
            ids.add(id)
        }
        const keyRef = profile.apiKeyEnv ?? defaultApiKeyRef(routeKey)
        if (providerId !== undefined) {
          const previous = draft.providers[providerId] ?? {}
          const overrides = { ...(previous.modelOverrides ?? {}) }
          for (const model of catalogModels()) {
            if (model.providerId !== providerId || model.type !== 'chat')
              continue
            overrides[model.id] = { ...(overrides[model.id] ?? {}), enabled: ids.has(model.id) }
          }
          const customModels: Record<string, CatalogModel> = { ...(previous.customModels ?? {}) }
          for (const id of ids) {
            if (catalogModels().some(model => model.providerId === providerId && model.id === id))
              continue
            customModels[id] = modelCardFromInfo(providerId, importedRoute.models.get(id) ?? { provider: routeKey, id, name: id }, profileById.get(id))
          }
          draft.providers[providerId] = {
            ...previous,
            enabled: true,
            routeKey,
            apiKeyRef: keyRef,
            imported: true,
            config: {
              ...(previous.config ?? {}),
              ...(typeof profile.baseURL === 'string' && profile.baseURL.length > 0 ? { baseURL: profile.baseURL } : {}),
            },
            modelOverrides: overrides,
            ...(Object.keys(customModels).length === 0 ? {} : { customModels }),
            updatedAt: now,
          }
          draft.importedProfiles[routeKey] = { routeKey, providerId, importedAt: now }
        }
        else {
          const slug = routeKey.toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-+|-+$/gu, '') || 'provider'
          let id = `imported-${slug}`
          let suffix = 2
          while (draft.providers[id] !== undefined)
            id = `imported-${slug}-${suffix++}`
          const models: Record<string, CatalogModel> = {}
          for (const model of importedRoute.models.values())
            models[model.id] = modelCardFromInfo(id, model, profileById.get(model.id))
          for (const idOfProfile of profileById.keys()) {
            if (models[idOfProfile] === undefined)
              models[idOfProfile] = modelCardFromInfo(id, { provider: routeKey, id: idOfProfile, name: profileById.get(idOfProfile)?.name ?? idOfProfile }, profileById.get(idOfProfile))
          }
          draft.providers[id] = {
            enabled: true,
            routeKey,
            apiKeyRef: keyRef,
            imported: true,
            config: {
              ...(typeof profile.baseURL === 'string' && profile.baseURL.length > 0 ? { baseURL: profile.baseURL } : {}),
            },
            customModels: models,
            customProvider: {
              name: profile.displayName ?? routeKey,
              sdkType: profile.api === 'anthropic-messages' ? 'anthropic' : profile.api === 'google-generative-ai' ? 'google' : 'openai',
              importedFromDsh: true,
            },
            updatedAt: now,
          }
          draft.importedProfiles[routeKey] = { routeKey, providerId: id, importedAt: now }
        }
      }
    })
  }

  async bootstrap(): Promise<ClientStateView> {
    await this.start()
    return this.clientState()
  }

  async clientState(): Promise<ClientStateView> {
    await this.start()
    const state = this.store.current
    const credentials: Record<string, CredentialStateView> = {}
    const providerIds = new Set([...catalogProviderIds(), ...Object.keys(state.providers)])
    for (const providerId of providerIds) {
      const providerState = state.providers[providerId]
      const routeKey = providerRouteKey(providerId, providerState)
      const ref = providerState?.apiKeyRef ?? defaultApiKeyRef(routeKey)
      credentials[providerId] = await this.credentialStatus(ref)
    }
    return { state: structuredClone(state), credentials }
  }

  private async credentialStatus(ref: string): Promise<CredentialStateView> {
    try {
      const info: CredentialInfo = await this.ctx.credentials.describe(asCredentialRef(ref))
      return {
        configured: info.configured,
        writable: info.writable,
        ...(info.source === undefined ? {} : { source: info.source }),
        ...(info.masked === undefined ? {} : { masked: info.masked }),
      }
    }
    catch {
      return { configured: false, writable: false }
    }
  }

  private routeKeyOf(providerId: string): string {
    return providerRouteKey(providerId, this.store.current.providers[providerId])
  }

  private credentialRefOf(providerId: string): string {
    const provider = this.store.current.providers[providerId]
    return provider?.apiKeyRef ?? defaultApiKeyRef(this.routeKeyOf(providerId))
  }

  async setProviderEnabled(providerId: string, enabled: boolean): Promise<ClientStateView> {
    await this.start()
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      draft.providers[providerId] = { ...previous, enabled, updatedAt: new Date().toISOString() }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async updateProviderConfig(providerId: string, patch: ProviderConfigPatch): Promise<ClientStateView> {
    await this.start()
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      const config: ProviderConfigState = { ...(previous.config ?? {}) }
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === undefined)
          delete config[key]
        else
          config[key] = value as ProviderConfigState[string]
      }
      draft.providers[providerId] = { ...previous, config, updatedAt: new Date().toISOString() }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async setProviderApiKey(providerId: string, value: string | null): Promise<ClientStateView> {
    await this.start()
    const ref = this.credentialRefOf(providerId)
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      draft.providers[providerId] = {
        ...previous,
        apiKeyRef: ref,
        updatedAt: new Date().toISOString(),
      }
    })
    if (value === null || value.trim() === '') {
      await this.ctx.credentials.unset(asCredentialRef(ref))
    }
    else {
      const trimmed = value.trim()
      if (!trimmed)
        throw new Error('API Key 不能为空')
      await this.ctx.credentials.set(asCredentialRef(ref), trimmed)
    }
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  private async hasConfiguredCredential(providerId: string): Promise<boolean> {
    const ref = this.credentialRefOf(providerId)
    try {
      return (await this.ctx.credentials.describe(asCredentialRef(ref))).configured
    }
    catch {
      return false
    }
  }

  private async reconcileOfficialProfiles(): Promise<void> {
    if (this.disposed)
      return
    await this.importOfficialProfiles()
    const profiles = readPiAiProfiles(this.ctx).profiles
    const owners = this.routeOwners(this.store.current)
    const entries: Array<{
      providerId: string
      route: string
      profile: PiAiProviderProfile
      profileModelMap: Map<string, PiAiModelProfile>
      enabledIds: Set<string>
      resolved: LlmModelInfo[]
      modelsKnown: boolean
    }> = []
    for (const [route, profile] of Object.entries(profiles)) {
      const providerId = owners.get(route)
      if (providerId === undefined)
        continue
      const profileModelMap = profileModels(profile)
      let resolved: LlmModelInfo[] = []
      let modelsKnown = profile.models !== undefined
      let enabledIds = new Set(profileModelMap.keys())
      if (!modelsKnown) {
        try {
          resolved = [...await this.ctx.llm.listModels(route)]
          enabledIds = new Set(resolved.map(model => model.id))
          modelsKnown = true
        }
        catch {
          enabledIds = new Set<string>()
        }
      }
      entries.push({ providerId, route, profile, profileModelMap, enabledIds, resolved, modelsKnown })
    }
    const before = new Set(this.knownProfileRoutes)
    const after = new Set(Object.keys(profiles))
    const now = new Date().toISOString()
    await this.store.transact((draft) => {
      for (const entry of entries) {
        const previous = draft.providers[entry.providerId] ?? {}
        const provider = providerOf(entry.providerId)
        const overrides = { ...(previous.modelOverrides ?? {}) }
        const customModels: Record<string, CatalogModel> = { ...(previous.customModels ?? {}) }

        if (entry.modelsKnown) {
          if (provider !== undefined) {
            for (const model of catalogModels()) {
              if (model.providerId !== entry.providerId || model.type !== 'chat')
                continue
              overrides[model.id] = { ...(overrides[model.id] ?? {}), enabled: entry.enabledIds.has(model.id) }
            }
          }
          for (const [id, model] of Object.entries(customModels)) {
            if (model.type === 'chat')
              overrides[id] = { ...(overrides[id] ?? {}), enabled: entry.enabledIds.has(id) }
          }
        }

        for (const [id, profileModel] of entry.profileModelMap) {
          const baseCatalogModel = catalogModels().find(model => model.providerId === entry.providerId && model.id === id)
          const resolvedModel = entry.resolved.find(model => model.id === id)
          if (baseCatalogModel !== undefined) {
            if (baseCatalogModel.type !== 'chat')
              continue
            const target = applyProfileModel(baseCatalogModel, profileModel)
            if (!isDeepStrictEqual(target, baseCatalogModel)) {
              customModels[id] = {
                ...(customModels[id] ?? {}),
                ...target,
                providerId: entry.providerId,
                source: customModels[id]?.source ?? 'builtin',
              }
            }
            else if (customModels[id]?.source === 'builtin') {
              delete customModels[id]
            }
          }
          else {
            const base = customModels[id] ?? modelCardFromInfo(entry.providerId, resolvedModel ?? { provider: entry.route, id, name: profileModel.name ?? id }, profileModel)
            const target = applyProfileModel(base as CatalogModel, profileModel)
            customModels[id] = {
              ...target,
              id,
              providerId: entry.providerId,
              type: 'chat',
              source: typeof target.source === 'string' ? target.source : 'imported',
            }
          }
        }

        for (const resolvedModel of entry.resolved) {
          if (catalogModels().some(model => model.providerId === entry.providerId && model.id === resolvedModel.id))
            continue
          if (customModels[resolvedModel.id] !== undefined)
            continue
          customModels[resolvedModel.id] = {
            ...modelCardFromInfo(entry.providerId, resolvedModel, entry.profileModelMap.get(resolvedModel.id)),
            source: 'imported',
          }
        }

        const config: ProviderConfigState = { ...(previous.config ?? {}) }
        if (typeof entry.profile.baseURL === 'string' && entry.profile.baseURL.length > 0)
          config.baseURL = entry.profile.baseURL
        else
          delete config.baseURL
        if (provider !== undefined && protocolForProvider(provider) === 'openai-completions')
          config.enableResponseApi = entry.profile.api === 'openai-responses'
        const apiKeyRef = entry.profile.apiKeyEnv ?? previous.apiKeyRef ?? defaultApiKeyRef(entry.route)
        const next: ProviderState = {
          ...previous,
          enabled: true,
          routeKey: entry.route,
          apiKeyRef,
          config,
          modelOverrides: overrides,
          customModels,
        }
        if (!isDeepStrictEqual(comparableProvider(previous), comparableProvider(next))) {
          next.updatedAt = now
          draft.providers[entry.providerId] = next
        }
      }

      for (const route of before) {
        if (after.has(route))
          continue
        const providerId = owners.get(route)
        const previous = providerId === undefined ? undefined : draft.providers[providerId]
        if (providerId !== undefined && previous !== undefined && previous.enabled === true)
          draft.providers[providerId] = { ...previous, enabled: false, updatedAt: now }
      }
    })
    this.knownProfileRoutes = after
  }

  async syncChatProfile(providerId: string): Promise<void> {
    const state = this.store.current
    const providerState = state.providers[providerId]
    const provider = providerOf(providerId)
    if (provider === undefined)
      return
    const routeKey = providerRouteKey(providerId, providerState)
    const enabled = providerState?.enabled ?? provider.enabled === true
    if (!enabled) {
      await removePiAiProfile(this.ctx, routeKey)
      return
    }
    if (!providerSupportsChat(providerId))
      return
    if (providerAiProtocol(provider, providerState) === undefined)
      return
    const ready = !providerRequiresApiKey(providerId) || await this.hasConfiguredCredential(providerId)
    if (!ready) {
      if (providerState?.imported !== true)
        await removePiAiProfile(this.ctx, routeKey)
      return
    }
    const profile = buildChatProfile(provider, providerState)
    if (profile === undefined)
      return
    const current = readPiAiProfiles(this.ctx).profiles[routeKey]
    const merged = mergeProfiles(current, profile)
    if (current !== undefined && isDeepStrictEqual(current, merged))
      return
    await writePiAiProfile(this.ctx, routeKey, merged)
  }

  async setModelEnabled(providerId: string, modelId: string, enabled: boolean): Promise<ClientStateView> {
    await this.start()
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      const models = providerModels(providerId, previous)
      if (!models.some(model => model.id === modelId))
        throw new Error(`未知模型：${providerId}/${modelId}`)
      draft.providers[providerId] = {
        ...previous,
        modelOverrides: {
          ...(previous.modelOverrides ?? {}),
          [modelId]: { ...(previous.modelOverrides?.[modelId] ?? {}), enabled },
        },
        updatedAt: new Date().toISOString(),
      }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async saveModel(providerId: string, modelId: string, patch: Partial<CatalogModel>, create: boolean): Promise<ClientStateView> {
    await this.start()
    if (!providerOf(providerId) && this.store.current.providers[providerId]?.customProvider === undefined)
      throw new Error(`未知服务商：${providerId}`)
    if (!/^[\w.:/@+-]+$/u.test(modelId))
      throw new Error('模型 ID 含有不支持的字符')
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      const models = providerModels(providerId, previous)
      const existingCatalog = catalogModels().some(model => model.providerId === providerId && model.id === modelId)
      const existing = models.find(model => model.id === modelId)
      if (create && existing !== undefined)
        throw new Error(`模型已存在：${modelId}`)
      if (!create && existing === undefined)
        throw new Error(`未知模型：${providerId}/${modelId}`)
      const customModels = { ...(previous.customModels ?? {}) }
      if (create) {
        const type = typeof patch.type === 'string' ? patch.type : 'chat'
        customModels[modelId] = {
          ...patch,
          id: modelId,
          providerId,
          displayName: patch.displayName || modelId,
          type,
          source: typeof patch.source === 'string' ? patch.source : 'custom',
          enabled: patch.enabled ?? true,
        } as CatalogModel
      }
      else if (existingCatalog && previous.customModels?.[modelId] === undefined) {
        customModels[modelId] = { ...existing!, ...patch, id: modelId, providerId } as CatalogModel
      }
      else {
        customModels[modelId] = { ...existing!, ...patch, id: modelId, providerId } as CatalogModel
      }
      const overrides = { ...(previous.modelOverrides ?? {}) }
      if (patch.enabled !== undefined)
        overrides[modelId] = { ...(overrides[modelId] ?? {}), enabled: patch.enabled }
      draft.providers[providerId] = {
        ...previous,
        ...(Object.keys(customModels).length === 0 ? {} : { customModels }),
        ...(Object.keys(overrides).length === 0 ? {} : { modelOverrides: overrides }),
        updatedAt: new Date().toISOString(),
      }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async deleteModel(providerId: string, modelId: string): Promise<ClientStateView> {
    await this.start()
    if (catalogModels().some(model => model.providerId === providerId && model.id === modelId))
      throw new Error('内置模型不能删除，只能停用')
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      const customModels = { ...(previous.customModels ?? {}) }
      if (customModels[modelId] === undefined)
        throw new Error(`未知的自定义模型：${providerId}/${modelId}`)
      delete customModels[modelId]
      const modelOverrides = { ...(previous.modelOverrides ?? {}) }
      delete modelOverrides[modelId]
      draft.providers[providerId] = {
        ...previous,
        ...(Object.keys(customModels).length === 0 ? { customModels: undefined } : { customModels }),
        modelOverrides,
        updatedAt: new Date().toISOString(),
      }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  private async resolvedApiKey(providerId: string): Promise<string | undefined> {
    try {
      const resolved = await this.ctx.credentials.resolve(asCredentialRef(this.credentialRefOf(providerId)))
      return resolved?.value
    }
    catch {
      return undefined
    }
  }

  private async discoveryFor(providerId: string): Promise<{ baseURL: string, api: string, apiKey?: string }> {
    const provider = providerOf(providerId)
    if (provider === undefined)
      throw new Error('该服务商不是 LobeHub 目录中的服务商')
    if (!providerSupportsChat(providerId))
      throw new Error('该服务商不支持对话模型')
    const providerState = this.store.current.providers[providerId]
    const api = providerAiProtocol(provider, providerState)
    if (api === undefined)
      throw new Error('该服务商的接口协议尚不支持 DSH 模型发现')
    const configured = typeof providerState?.config?.baseURL === 'string' ? providerState.config.baseURL : undefined
    const baseURL = configured !== undefined && configured.length > 0 ? configured : defaultBaseURL(providerId)
    if (baseURL === undefined)
      throw new Error('请先填写 API 代理地址')
    const apiKey = providerRequiresApiKey(providerId) ? await this.resolvedApiKey(providerId) : undefined
    if (providerRequiresApiKey(providerId) && (apiKey === undefined || apiKey.length === 0))
      throw new Error('请先配置 API Key')
    return { baseURL, api, ...(apiKey === undefined ? {} : { apiKey }) }
  }

  async checkProvider(providerId: string): Promise<ProviderCheckResult> {
    await this.start()
    try {
      const request = await this.discoveryFor(providerId)
      await this.ctx.llm.discoverModels('llm-pi-ai', request)
      return { ok: true }
    }
    catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  }

  async fetchProviderModels(providerId: string): Promise<ProviderFetchResult> {
    await this.start()
    const request = await this.discoveryFor(providerId)
    const discovered = await this.ctx.llm.discoverModels('llm-pi-ai', request)
    const result = await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      const customModels: Record<string, CatalogModel> = { ...(previous.customModels ?? {}) }
      const catalogKeys = new Set(catalogModels().filter(model => model.providerId === providerId).map(model => model.id))
      let added = 0
      for (const remote of discovered) {
        if (catalogKeys.has(remote.id))
          continue
        const existing = customModels[remote.id]
        if (existing !== undefined && existing.source !== 'remote')
          continue
        if (existing === undefined)
          added++
        const abilities: Record<string, boolean> = {}
        if (remote.inputModalities?.includes('image'))
          abilities.vision = true
        customModels[remote.id] = {
          ...(existing ?? {}),
          id: remote.id,
          providerId,
          displayName: existing?.displayName ?? remote.name ?? remote.id,
          type: 'chat',
          source: 'remote',
          enabled: existing?.enabled ?? false,
          ...(remote.contextWindow === undefined ? {} : { contextWindowTokens: remote.contextWindow }),
          ...(remote.maxTokens === undefined ? {} : { maxOutput: remote.maxTokens }),
          ...(Object.keys(abilities).length === 0 ? {} : { abilities }),
        } as CatalogModel
      }
      draft.providers[providerId] = {
        ...previous,
        customModels,
        updatedAt: new Date().toISOString(),
      }
      return added
    })
    await this.syncChatProfile(providerId)
    return { ...(await this.clientState()), added: result, total: discovered.length }
  }

  async updateOfficialProfile(routeKey: string, profile: PiAiProviderProfile | null): Promise<void> {
    if (profile === null)
      await removePiAiProfile(this.ctx, routeKey)
    else
      await writePiAiProfile(this.ctx, routeKey, profile)
  }

  catalogData(): { providers: CatalogProvider[], models: CatalogModel[] } {
    return { providers: [...catalogProviderIds()].map(id => providerOf(id)).filter((provider): provider is CatalogProvider => provider !== undefined), models: [...catalogModels()] }
  }
}

let runtime: ProviderRuntime | undefined

async function activeRuntime(): Promise<ProviderRuntime> {
  if (runtime === undefined) {
    runtime = new ProviderRuntime(getServerContext<Context>(server), resolveUnifiedProviderStatePath())
  }
  await runtime.start()
  return runtime
}

export const providers = defineService({
  async start(): Promise<() => Promise<void>> {
    const current = await activeRuntime()
    return async () => {
      if (runtime === current)
        runtime = undefined
      await current.dispose()
    }
  },
  async clientState(): Promise<ClientStateView> {
    return (await activeRuntime()).clientState()
  },
  async setProviderEnabled(providerId: string, enabled: boolean): Promise<ClientStateView> {
    return (await activeRuntime()).setProviderEnabled(providerId, enabled)
  },
  async updateProviderConfig(providerId: string, patch: ProviderConfigPatch): Promise<ClientStateView> {
    return (await activeRuntime()).updateProviderConfig(providerId, patch)
  },
  async setProviderApiKey(providerId: string, value: string | null): Promise<ClientStateView> {
    return (await activeRuntime()).setProviderApiKey(providerId, value)
  },
  async setModelEnabled(providerId: string, modelId: string, enabled: boolean): Promise<ClientStateView> {
    return (await activeRuntime()).setModelEnabled(providerId, modelId, enabled)
  },
  async saveModel(providerId: string, modelId: string, patch: Partial<CatalogModel>, create: boolean): Promise<ClientStateView> {
    return (await activeRuntime()).saveModel(providerId, modelId, patch, create)
  },
  async deleteModel(providerId: string, modelId: string): Promise<ClientStateView> {
    return (await activeRuntime()).deleteModel(providerId, modelId)
  },
  async checkProvider(providerId: string): Promise<ProviderCheckResult> {
    return (await activeRuntime()).checkProvider(providerId)
  },
  async fetchProviderModels(providerId: string): Promise<ProviderFetchResult> {
    return (await activeRuntime()).fetchProviderModels(providerId)
  },
})
