import type { Context } from '@deepseek-ai/cordis'
import type { AuthorizationPrompt } from '@deepseek-ai/dsh-authorization'
import type { CredentialInfo, CredentialKey, CredentialRef } from '@deepseek-ai/dsh-credentials'
import type { SpeechProvider, SpeechProviderId, SpeechProviderInfo, Transcript } from '@deepseek-ai/dsh-experimental-speech-to-text'
import type { LlmConfigurableProvider, LlmModelInfo } from '@deepseek-ai/dsh-llm'
import type { PiAiModelProfile, PiAiProviderProfile } from '@deepseek-ai/dsh-llm-pi-ai'
import type {} from '@deepseek-ai/dsh-settings'
import type { CatalogModel, CatalogProvider, ProviderConfigState, ProviderState, UnifiedProviderState } from '../types/provider'
import type { ClientStateView, CreateCustomProviderInput, CredentialStateView, OAuthPromptView, OAuthStatusView, ProviderCheckResult, ProviderConfigPatch, ProviderFetchResult, UpdateCustomProviderInput } from './providers.types'
import { isDeepStrictEqual } from 'node:util'
import { getServerContext } from 'dsh-h3/utils'
import { catalogModels, catalogProviderIds, providerOf } from '../catalog/snapshot'
import { defaultBaseURL, providerRequiresApiKey, providerSupportsChat } from '../lib/lobehub-adapters'
import { isOAuthProviderId, lobeProviderIdForOAuthRoute, oauthCredentialKey } from '../lib/oauth-providers'
import { isOfficialDeepSeek, OFFICIAL_DEEPSEEK_API_KEY_REF, OFFICIAL_DEEPSEEK_PROVIDER_ID, OFFICIAL_DEEPSEEK_ROUTE_KEY } from '../lib/official-deepseek'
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
import { hasProtectedHeaders, normalizeProviderHeaders, ProviderHeaderError, publicProviderHeaders } from '../utils/provider-headers'
import { enabledModels, providerModels } from '../utils/provider-models'
import { protocolForProvider, supportsProviderHeaders } from '../utils/provider-protocol'
import { defineService } from '../utils/service'
import { transcribeOpenAiSpeech } from './speech'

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
  const oauthProviderId = lobeProviderIdForOAuthRoute(routeKey)
  if (oauthProviderId !== undefined)
    return oauthProviderId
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

function profileConfig(profile: PiAiProviderProfile, previous?: ProviderConfigState): ProviderConfigState {
  const config: ProviderConfigState = { ...previous }
  if (profile.baseURL)
    config.baseURL = profile.baseURL
  else
    delete config.baseURL
  const headers = publicProviderHeaders(profile.headers)
  if (Object.keys(headers).length > 0)
    config.headers = headers
  else
    delete config.headers
  return config
}

function mergeProfiles(existing: PiAiProviderProfile | undefined, desired: PiAiProviderProfile): PiAiProviderProfile {
  if (existing === undefined)
    return desired
  const existingModels = new Map((existing.models ?? []).map(model => [model.id, model]))
  const merged = {
    ...existing,
    ...desired,
    models: desired.models?.map(model => ({ ...(existingModels.get(model.id) ?? {}), ...model })),
  }
  if (hasProtectedHeaders(existing.headers)) {
    if (desired.baseURL !== existing.baseURL)
      throw new ProviderHeaderError('请先在 DSH 模型配置中处理受保护的请求头')
    merged.headers = existing.headers
  }
  else if (!desired.headers && desired.api) {
    delete merged.headers
  }
  return merged
}

interface OAuthAttempt {
  providerId: string
  routeKey: string
  controller: AbortController
  state: 'running' | 'prompt' | 'authorized' | 'failed' | 'cancelled'
  message?: string
  url?: string
  code?: string
  error?: string
  prompt?: OAuthPromptView
  resolvePrompt?: (value: string) => void
  rejectPrompt?: (error: Error) => void
}

const oauthAttempts = new Map<string, OAuthAttempt>()

class ProviderRuntime {
  private readonly store: UnifiedStateStore
  private directoryHandle: { (): void, replace: (entries: readonly LlmConfigurableProvider[]) => void } | undefined
  private directoryEntries: LlmConfigurableProvider[] = []
  private startup: Promise<void> | undefined
  private disposed = false
  private offSettings: (() => void) | undefined
  private reconcileQueue: Promise<void> = Promise.resolve()
  private knownProfileRoutes = new Set<string>()
  private speechRegistrations = new Map<string, { signature: string, dispose: () => Promise<void> }>()
  private speechSync: Promise<void> = Promise.resolve()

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
    for (const entry of [...this.speechRegistrations.values()]) {
      try {
        await entry.dispose()
      }
      catch {
        // The speech registry may already have been disposed with its own plugin.
      }
    }
    this.speechRegistrations.clear()
  }

  private async initialize(): Promise<void> {
    await this.store.load()
    await this.migrateDeepSeekToOfficial()
    await this.reconcileOfficialProfiles()
    this.installDirectory()
    this.knownProfileRoutes = new Set(Object.keys(readPiAiProfiles(this.ctx).profiles))
    this.offSettings = this.ctx.on('settings/document-updated', (ns) => {
      if (ns === 'llm-pi-ai')
        this.scheduleReconcile()
    })
    this.ctx.on('internal/service', (service: string) => {
      if (service === 'speechToText')
        void this.syncSpeechProviders()
    })
  }

  /** DeepSeek is DSH's own provider (`deepseek-official`); switch legacy lobe-deepseek state to its official API-key credential. */
  private async migrateDeepSeekToOfficial(): Promise<void> {
    const previous = this.store.current.providers[OFFICIAL_DEEPSEEK_PROVIDER_ID]
    if (previous === undefined)
      return
    const legacyRoute = previous.routeKey === undefined ? 'lobe-deepseek' : previous.routeKey
    if (legacyRoute !== OFFICIAL_DEEPSEEK_ROUTE_KEY && legacyRoute.startsWith('lobe-'))
      await removePiAiProfile(this.ctx, legacyRoute)
    const legacyRef = previous.apiKeyRef ?? defaultApiKeyRef(legacyRoute)
    if (legacyRef !== OFFICIAL_DEEPSEEK_API_KEY_REF) {
      try {
        const target = await this.ctx.credentials.describe(asCredentialRef(OFFICIAL_DEEPSEEK_API_KEY_REF))
        if (!target.configured) {
          const source = await this.ctx.credentials.resolve(asCredentialRef(legacyRef))
          if (source?.value !== undefined && source.value.length > 0)
            await this.ctx.credentials.set(asCredentialRef(OFFICIAL_DEEPSEEK_API_KEY_REF), source.value)
        }
      }
      catch {
        // A missing legacy secret just means there is nothing to migrate; the UI will ask for the key again.
      }
    }
    if (previous.routeKey !== OFFICIAL_DEEPSEEK_ROUTE_KEY || previous.apiKeyRef !== OFFICIAL_DEEPSEEK_API_KEY_REF) {
      await this.store.transact((draft) => {
        const current = draft.providers[OFFICIAL_DEEPSEEK_PROVIDER_ID]
        if (current === undefined)
          return
        current.routeKey = OFFICIAL_DEEPSEEK_ROUTE_KEY
        current.apiKeyRef = OFFICIAL_DEEPSEEK_API_KEY_REF
        current.updatedAt = new Date().toISOString()
      })
    }
  }

  private syncSpeechProviders(): Promise<void> {
    this.speechSync = this.speechSync.then(() => this.reconcileSpeechProviders()).catch((error: unknown) => {
      this.ctx.logger?.warn?.(`[dsh-unified-provider] 同步 ASR 提供方失败：${error === undefined ? '' : Error.isError(error) ? error.message : String(error)}`)
    })
    return this.speechSync
  }

  private async reconcileSpeechProviders(): Promise<void> {
    if (this.disposed)
      return
    const speech = this.ctx.get('speechToText')
    if (speech === undefined) {
      for (const entry of [...this.speechRegistrations.values()]) {
        try {
          await entry.dispose()
        }
        catch {
          // The service disappeared before its registrations could be released.
        }
      }
      this.speechRegistrations.clear()
      return
    }
    const desired = new Map<string, { signature: string, provider: SpeechProvider }>()
    for (const [providerId, providerState] of Object.entries(this.store.current.providers)) {
      const provider = this.providerDefinition(providerId)
      if (provider === undefined || protocolForProvider(provider) !== 'openai-completions')
        continue
      if (!(providerState.enabled ?? provider.enabled === true))
        continue
      if (this.providerNeedsApiKey(providerId) && !(await this.hasConfiguredCredential(providerId)))
        continue
      for (const model of enabledModels(providerId, providerState, 'asr')) {
        const id = `dsh-unified-provider:asr:${providerId}:${model.id}`
        const name = `${provider.name} · ${model.displayName || model.id}`
        const info: SpeechProviderInfo = {
          id: id as SpeechProviderId,
          name,
          location: 'cloud',
          languages: ['auto', 'zh', 'en', 'ja', 'ko', 'fr', 'de', 'es'],
        }
        desired.set(id, {
          signature: JSON.stringify(info),
          provider: {
            info,
            transcribe: (input, signal): Promise<Transcript> => this.transcribeAsr(providerId, model.id, input, signal),
          },
        })
      }
    }
    for (const [id, entry] of [...this.speechRegistrations]) {
      if (desired.get(id)?.signature === entry.signature)
        continue
      try {
        await entry.dispose()
      }
      catch {
        // A withdrawn registration is already settled.
      }
      this.speechRegistrations.delete(id)
    }
    for (const [id, next] of desired) {
      if (this.speechRegistrations.has(id))
        continue
      try {
        const dispose = speech.register(next.provider)
        this.speechRegistrations.set(id, { signature: next.signature, dispose })
        this.ctx.logger?.info?.(`[dsh-unified-provider] registered speech provider ${id}`)
      }
      catch (error) {
        this.ctx.logger?.warn?.(`[dsh-unified-provider] 注册 ASR 提供方 ${id} 失败：${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  private async transcribeAsr(providerId: string, modelId: string, input: Parameters<SpeechProvider['transcribe']>[0], signal: AbortSignal): Promise<Transcript> {
    const state = this.store.current.providers[providerId]
    const provider = this.providerDefinition(providerId)
    if (provider === undefined || !(state?.enabled ?? provider.enabled === true))
      throw new Error('ASR 服务商已停用')
    const configured = typeof state.config?.baseURL === 'string' ? state.config.baseURL : undefined
    const baseURL = configured !== undefined && configured.length > 0 ? configured : defaultBaseURL(providerId)
    if (baseURL === undefined)
      throw new Error('请先填写 ASR 服务商的 API 地址')
    const apiKey = this.providerNeedsApiKey(providerId) ? await this.resolvedApiKey(providerId) : undefined
    if (!isDeepStrictEqual(state, this.store.current.providers[providerId]))
      throw new Error('ASR 服务商配置已变更，请重新尝试')
    const headers = supportsProviderHeaders(provider) ? publicProviderHeaders(state.config?.headers) : {}
    return transcribeOpenAiSpeech({ baseURL, headers, ...(apiKey === undefined || apiKey.length === 0 ? {} : { apiKey }), modelId }, input, signal)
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

  private directoryEntriesFor(state: UnifiedProviderState): LlmConfigurableProvider[] {
    const entries = chatDirectoryEntries(id => providerRouteKey(id, state.providers[id]))
    for (const [id, providerState] of Object.entries(state.providers)) {
      if (providerState.customProvider === undefined)
        continue
      const provider = providerRouteKey(id, providerState)
      if (entries.some(entry => entry.provider === provider))
        continue
      entries.push({
        provider,
        displayName: providerState.customProvider.name,
        settingsNs: 'llm-pi-ai',
        settingsPath: ['providers', provider],
        declared: true,
      })
    }
    return entries
  }

  private installDirectory(): void {
    if (this.directoryHandle !== undefined || this.disposed)
      return
    const existing = new Set(this.ctx.llm.listConfigurableProviders().map(entry => entry.provider))
    const entries = this.directoryEntriesFor(this.store.current).filter(entry => !existing.has(entry.provider))
    if (entries.length === 0)
      return
    this.directoryHandle = this.ctx.llm.registerConfigurableProviders(entries)
    this.directoryEntries = entries
  }

  private refreshDirectory(): void {
    if (this.directoryHandle === undefined)
      return
    const own = new Set(this.directoryEntries.map(entry => entry.provider))
    const foreign = new Set(this.ctx.llm.listConfigurableProviders()
      .filter(entry => !own.has(entry.provider))
      .map(entry => entry.provider))
    const entries = this.directoryEntriesFor(this.store.current).filter(entry => !foreign.has(entry.provider))
    this.directoryHandle.replace(entries)
    this.directoryEntries = entries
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
            config: profileConfig(profile, previous.config),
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
            config: profileConfig(profile),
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
      const ref = this.credentialRefOf(providerId)
      credentials[providerId] = await this.credentialStatus(ref)
    }
    const visible = structuredClone(state)
    for (const provider of Object.values(visible.providers)) {
      if (provider.config?.headers !== undefined)
        provider.config.headers = publicProviderHeaders(provider.config.headers)
    }
    return { state: visible, credentials }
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
    if (isOfficialDeepSeek(providerId))
      return OFFICIAL_DEEPSEEK_API_KEY_REF
    const provider = this.store.current.providers[providerId]
    return provider?.apiKeyRef ?? defaultApiKeyRef(this.routeKeyOf(providerId))
  }

  private providerDefinition(providerId: string): CatalogProvider | undefined {
    const catalog = providerOf(providerId)
    if (catalog !== undefined)
      return catalog
    const custom = this.store.current.providers[providerId]?.customProvider
    if (custom === undefined)
      return undefined
    return {
      id: providerId,
      name: custom.name,
      description: custom.description ?? '',
      enabled: true,
      settings: {
        sdkType: custom.sdkType,
        supportResponsesApi: custom.sdkType === 'openai' || custom.sdkType === 'router',
        showModelFetcher: true,
        proxyUrl: {},
      },
    }
  }

  private providerNeedsApiKey(providerId: string): boolean {
    if (isOAuthProviderId(providerId))
      return false
    const custom = this.store.current.providers[providerId]?.customProvider
    return custom === undefined ? providerRequiresApiKey(providerId) : custom.sdkType !== 'ollama'
  }

  private async hasOAuthCredential(providerId: string): Promise<boolean> {
    const routeKey = providerRouteKey(providerId, this.store.current.providers[providerId])
    try {
      const record = await this.ctx.credentials.describeRecord(oauthCredentialKey(routeKey) as CredentialKey)
      return record.configured && record.kind === 'grant'
    }
    catch {
      return false
    }
  }

  async setProviderEnabled(providerId: string, enabled: boolean): Promise<ClientStateView> {
    await this.start()
    if (!enabled)
      this.requireEditableHeaders(providerId)
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      draft.providers[providerId] = { ...previous, enabled, updatedAt: new Date().toISOString() }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  private requireEditableHeaders(providerId: string): void {
    const profile = readPiAiProfiles(this.ctx).profiles[this.routeKeyOf(providerId)]
    if (hasProtectedHeaders(profile?.headers))
      throw new ProviderHeaderError('此服务商包含受保护的请求头，请先在 DSH 模型配置中处理')
  }

  async updateProviderConfig(providerId: string, patch: ProviderConfigPatch): Promise<ClientStateView> {
    await this.start()
    const provider = this.providerDefinition(providerId)
    if (provider === undefined)
      throw new Error('未知服务商')
    const old = this.store.current.providers[providerId]
    const headers = patch.headers == null ? {} : normalizeProviderHeaders(patch.headers)
    if (Object.hasOwn(patch, 'headers')) {
      if (!supportsProviderHeaders(provider))
        throw new ProviderHeaderError('此服务商不支持自定义请求头')
      this.requireEditableHeaders(providerId)
    }
    const previousURL = old?.config?.baseURL || defaultBaseURL(providerId)
    const nextURL = Object.hasOwn(patch, 'baseURL') ? patch.baseURL || defaultBaseURL(providerId) : previousURL
    if (nextURL !== previousURL) {
      this.requireEditableHeaders(providerId)
      if (nextURL) {
        const url = typeof nextURL === 'string' ? URL.parse(nextURL) : null
        if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password)
          throw new ProviderHeaderError('请使用不含凭据的 HTTP(S) 接口地址')
      }
    }
    const changedOrigin = previousURL !== nextURL && (!previousURL || !nextURL || new URL(previousURL).origin !== new URL(nextURL).origin)
    if (changedOrigin) {
      if (Object.keys(headers).length > 0)
        throw new ProviderHeaderError('请先保存新地址再设置请求头')
      if (previousURL && this.providerNeedsApiKey(providerId) && (await this.ctx.credentials.describe(asCredentialRef(this.credentialRefOf(providerId)))).configured)
        throw new ProviderHeaderError('更换接口来源前请先移除旧 API Key')
    }
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      if (!isDeepStrictEqual(old, draft.providers[providerId]))
        throw new Error('服务商配置已变更，请刷新后重试')
      const config: ProviderConfigState = { ...(previous.config ?? {}) }
      for (const [key, value] of Object.entries(patch)) {
        if (key === 'headers' || key === '__proto__' || key === 'prototype' || key === 'constructor')
          continue
        if (value === null || value === undefined)
          delete config[key]
        else
          config[key] = value as ProviderConfigState[string]
      }
      if (changedOrigin || Object.hasOwn(patch, 'headers')) {
        if (Object.keys(headers).length > 0)
          config.headers = headers
        else
          delete config.headers
      }
      draft.providers[providerId] = { ...previous, config, updatedAt: new Date().toISOString() }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async setProviderApiKey(providerId: string, value: string | null): Promise<ClientStateView> {
    await this.start()
    if (!value?.trim())
      this.requireEditableHeaders(providerId)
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

        const config = profileConfig(entry.profile, previous.config)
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
    await this.syncSpeechProviders()
  }

  async syncChatProfile(providerId: string): Promise<void> {
    await this.syncSpeechProviders()
    // DeepSeek is owned by the host's `deepseek-official` provider; never create a second lobe- route or llm-pi-ai profile for it.
    if (isOfficialDeepSeek(providerId))
      return
    const state = this.store.current
    const providerState = state.providers[providerId]
    const provider = this.providerDefinition(providerId)
    if (provider === undefined)
      return
    const routeKey = providerRouteKey(providerId, providerState)
    const enabled = providerState?.enabled ?? provider.enabled === true
    if (!enabled) {
      await removePiAiProfile(this.ctx, routeKey)
      return
    }
    if (providerAiProtocol(provider, providerState) === undefined)
      return
    const ready = isOAuthProviderId(providerId)
      ? await this.hasOAuthCredential(providerId)
      : !this.providerNeedsApiKey(providerId) || await this.hasConfiguredCredential(providerId)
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

  private async discoveryFor(providerId: string): Promise<{ provider?: string, baseURL: string, api: string, apiKey?: string }> {
    const provider = this.providerDefinition(providerId)
    if (provider === undefined)
      throw new Error('未知服务商')
    if (providerOf(providerId) !== undefined && !providerSupportsChat(providerId))
      throw new Error('该服务商不支持对话模型')
    const providerState = this.store.current.providers[providerId]
    const api = providerAiProtocol(provider, providerState)
    if (api === undefined)
      throw new Error('该服务商的接口协议尚不支持 DSH 模型发现')
    const configured = typeof providerState?.config?.baseURL === 'string' ? providerState.config.baseURL : undefined
    const baseURL = configured !== undefined && configured.length > 0 ? configured : defaultBaseURL(providerId)
    if (baseURL === undefined)
      throw new Error('请先填写 API 代理地址')
    const apiKey = this.providerNeedsApiKey(providerId) ? await this.resolvedApiKey(providerId) : undefined
    if (this.providerNeedsApiKey(providerId) && (apiKey === undefined || apiKey.length === 0))
      throw new Error('请先配置 API Key')
    if (!isDeepStrictEqual(providerState, this.store.current.providers[providerId]))
      throw new Error('服务商配置已变更，请重试')
    const headers = publicProviderHeaders(providerState?.config?.headers)
    if (supportsProviderHeaders(provider) && Object.keys(headers).length > 0) {
      const route = this.routeKeyOf(providerId)
      const profile = readPiAiProfiles(this.ctx).profiles[route]
      if (profile?.baseURL !== baseURL || profile.api !== api || !isDeepStrictEqual(profile.headers, headers))
        throw new ProviderHeaderError('自定义请求头需要匹配的 DSH 模型配置，请先启用服务商并配置对话模型')
      return { provider: route, baseURL, api, ...(apiKey === undefined ? {} : { apiKey }) }
    }
    return { baseURL, api, ...(apiKey === undefined ? {} : { apiKey }) }
  }

  async updateCustomProvider(providerId: string, patch: UpdateCustomProviderInput): Promise<ClientStateView> {
    await this.start()
    const previous = this.store.current.providers[providerId]
    if (previous?.customProvider === undefined)
      throw new Error('只能编辑自定义服务商')
    if (patch.sdkType !== undefined && !['openai', 'anthropic', 'google', 'ollama', 'router'].includes(patch.sdkType))
      throw new Error('不支持的接口协议')
    if (patch.logo !== undefined && patch.logo !== null && patch.logo.trim().length > 0) {
      try {
        const parsed = new URL(patch.logo.trim())
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
          throw new Error('logo')
      }
      catch {
        throw new Error('服务商 Logo 必须是合法的 http(s) URL')
      }
    }
    const nextCustom = {
      ...previous.customProvider,
      ...(patch.name === undefined ? {} : { name: patch.name.trim() || previous.customProvider.name }),
      ...(patch.description === undefined ? {} : { description: patch.description === null ? undefined : patch.description.trim() || undefined }),
      ...(patch.logo === undefined ? {} : { logo: patch.logo === null ? undefined : patch.logo.trim() || undefined }),
      ...(patch.sdkType === undefined ? {} : { sdkType: patch.sdkType }),
    }
    await this.store.transact((draft) => {
      const current = draft.providers[providerId]
      if (current === undefined)
        return
      draft.providers[providerId] = {
        ...current,
        customProvider: nextCustom,
        updatedAt: new Date().toISOString(),
      }
    })
    this.refreshDirectory()
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async deleteCustomProvider(providerId: string): Promise<ClientStateView> {
    await this.start()
    const previous = this.store.current.providers[providerId]
    if (previous?.customProvider === undefined)
      throw new Error('只能删除自定义服务商')
    const routeKey = providerRouteKey(providerId, previous)
    await removePiAiProfile(this.ctx, routeKey)
    if (previous.apiKeyRef !== undefined) {
      try {
        await this.ctx.credentials.unset(asCredentialRef(previous.apiKeyRef))
      }
      catch {
        // A credential supplied by the environment is not ours to remove.
      }
    }
    await this.store.transact((draft) => {
      delete draft.providers[providerId]
      for (const [key, imported] of Object.entries(draft.importedProfiles)) {
        if (imported.routeKey === routeKey || imported.providerId === providerId)
          delete draft.importedProfiles[key]
      }
    })
    this.refreshDirectory()
    return this.clientState()
  }

  async clearRemoteModels(providerId: string): Promise<ClientStateView> {
    await this.start()
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      const customModels = { ...(previous.customModels ?? {}) }
      const modelOverrides = { ...(previous.modelOverrides ?? {}) }
      for (const [id, model] of Object.entries(customModels)) {
        if (model.source !== 'remote')
          continue
        delete customModels[id]
        delete modelOverrides[id]
      }
      draft.providers[providerId] = {
        ...previous,
        customModels: Object.keys(customModels).length === 0 ? undefined : customModels,
        modelOverrides,
        updatedAt: new Date().toISOString(),
      }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async resetModels(providerId: string): Promise<ClientStateView> {
    await this.start()
    await this.store.transact((draft) => {
      const previous = draft.providers[providerId] ?? {}
      draft.providers[providerId] = {
        ...previous,
        customModels: undefined,
        modelOverrides: undefined,
        updatedAt: new Date().toISOString(),
      }
    })
    await this.syncChatProfile(providerId)
    return this.clientState()
  }

  async createCustomProvider(input: CreateCustomProviderInput): Promise<ClientStateView> {
    await this.start()
    const id = input.id.trim().toLowerCase()
    if (!/^[\d_a-z-]+$/u.test(id))
      throw new Error('服务商 ID 只能包含小写字母、数字、下划线和连字符')
    if (providerOf(id) !== undefined || this.store.current.providers[id] !== undefined)
      throw new Error('服务商 ID 已存在')
    if (!['openai', 'anthropic', 'google', 'ollama', 'router'].includes(input.sdkType))
      throw new Error('不支持的接口协议')
    const baseURL = input.baseURL.trim()
    let parsed: URL
    try {
      parsed = new URL(baseURL)
    }
    catch {
      throw new Error('API 代理地址必须是合法 URL')
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
      throw new Error('API 代理地址必须使用 http(s)')
    if (input.logo !== undefined && input.logo.trim().length > 0) {
      try {
        const logo = new URL(input.logo.trim())
        if (logo.protocol !== 'http:' && logo.protocol !== 'https:')
          throw new Error('logo')
      }
      catch {
        throw new Error('服务商 Logo 必须是合法的 http(s) URL')
      }
    }
    const routeKey = `lobe-custom-${id}`
    const apiKeyRef = defaultApiKeyRef(routeKey)
    await this.store.transact((draft) => {
      draft.providers[id] = {
        enabled: true,
        routeKey,
        apiKeyRef,
        config: { baseURL },
        customProvider: {
          name: input.name?.trim() || id,
          ...(input.description?.trim() ? { description: input.description.trim() } : {}),
          ...(input.logo?.trim() ? { logo: input.logo.trim() } : {}),
          sdkType: input.sdkType,
        },
        updatedAt: new Date().toISOString(),
      }
    })
    if (input.apiKey !== undefined && input.apiKey.trim().length > 0)
      await this.ctx.credentials.set(asCredentialRef(apiKeyRef), input.apiKey.trim())
    this.refreshDirectory()
    await this.syncChatProfile(id)
    return this.clientState()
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

  private oauthView(providerId: string, state: OAuthAttempt | undefined, signedIn: boolean, available: boolean): OAuthStatusView {
    return {
      providerId,
      state: state?.state ?? 'idle',
      signedIn,
      available,
      ...(state?.message === undefined ? {} : { message: state.message }),
      ...(state?.url === undefined ? {} : { url: state.url }),
      ...(state?.code === undefined ? {} : { code: state.code }),
      ...(state?.prompt === undefined ? {} : { prompt: state.prompt }),
      ...(state?.error === undefined ? {} : { error: state.error }),
    }
  }

  private async oauthStatusOf(providerId: string): Promise<OAuthStatusView> {
    if (!isOAuthProviderId(providerId))
      throw new Error('该服务商不使用 OAuth 登录')
    const routeKey = providerRouteKey(providerId, this.store.current.providers[providerId])
    const attempt = oauthAttempts.get(providerId)
    const signedIn = await this.hasOAuthCredential(providerId)
    const authorization = this.ctx.get('authorization')
    const available = authorization?.describe(oauthCredentialKey(routeKey) as CredentialKey) !== undefined
    return this.oauthView(providerId, attempt, signedIn, available)
  }

  async oauthStatus(providerId: string): Promise<OAuthStatusView> {
    await this.start()
    return this.oauthStatusOf(providerId)
  }

  async oauthStart(providerId: string): Promise<OAuthStatusView> {
    await this.start()
    if (!isOAuthProviderId(providerId))
      throw new Error('该服务商不使用 OAuth 登录')
    const authorization = this.ctx.get('authorization')
    if (authorization === undefined)
      throw new Error('当前 DSH 实例没有可用的授权登录服务')
    const routeKey = providerRouteKey(providerId, this.store.current.providers[providerId])
    const key = oauthCredentialKey(routeKey) as CredentialKey
    if (authorization.describe(key) === undefined)
      throw new Error('当前 pi-ai 版本没有注册这个服务商的登录流程')
    const previous = oauthAttempts.get(providerId)
    if (previous !== undefined && (previous.state === 'running' || previous.state === 'prompt'))
      return this.oauthStatusOf(providerId)
    const attempt: OAuthAttempt = {
      providerId,
      routeKey,
      controller: new AbortController(),
      state: 'running',
    }
    oauthAttempts.set(providerId, attempt)
    const interaction = {
      notify: (notice: { message: string, url?: string, code?: string }) => {
        attempt.message = notice.message
        if (notice.url !== undefined)
          attempt.url = notice.url
        if (notice.code !== undefined)
          attempt.code = notice.code
      },
      prompt: (prompt: AuthorizationPrompt) => new Promise<string>((resolve, reject) => {
        if (prompt.kind === 'select' && prompt.options.some(option => option.id === 'device_code')) {
          resolve('device_code')
          return
        }
        attempt.state = 'prompt'
        if (prompt.kind === 'select') {
          attempt.prompt = {
            kind: 'select',
            message: prompt.message,
            ...(prompt.options === undefined ? {} : { options: prompt.options.map(option => ({ id: option.id, label: option.label, ...(option.description === undefined ? {} : { description: option.description }) })) }),
          }
        }
        else {
          attempt.prompt = {
            kind: prompt.kind,
            message: prompt.message,
            ...(prompt.placeholder === undefined ? {} : { placeholder: prompt.placeholder }),
          }
        }
        attempt.resolvePrompt = (value) => {
          attempt.prompt = undefined
          attempt.resolvePrompt = undefined
          attempt.rejectPrompt = undefined
          attempt.state = 'running'
          resolve(value)
        }
        attempt.rejectPrompt = (error) => {
          attempt.prompt = undefined
          attempt.resolvePrompt = undefined
          attempt.rejectPrompt = undefined
          reject(error)
        }
        prompt.signal?.addEventListener('abort', () => {
          attempt.rejectPrompt?.(new Error('登录提示已取消'))
        }, { once: true })
      }),
    }
    void authorization.begin({ key, method: 'oauth', interaction, signal: attempt.controller.signal }).then(
      () => {
        attempt.state = 'authorized'
        attempt.message = '登录成功'
        attempt.prompt = undefined
        void this.syncChatProfile(providerId).catch((error: unknown) => {
          this.ctx.logger?.warn?.(`[dsh-unified-provider] 授权后同步模型配置失败：${error instanceof Error ? error.message : String(error)}`)
        })
      },
      (error: unknown) => {
        if (error instanceof Error && error.name === 'AuthorizationError' && error.message.includes('cancelled')) {
          attempt.state = 'cancelled'
        }
        else if (attempt.controller.signal.aborted) {
          attempt.state = 'cancelled'
        }
        else {
          attempt.state = 'failed'
          attempt.error = error instanceof Error ? error.message : String(error)
        }
        attempt.prompt = undefined
      },
    )
    return this.oauthStatusOf(providerId)
  }

  async oauthAnswer(providerId: string, value: string): Promise<OAuthStatusView> {
    await this.start()
    const attempt = oauthAttempts.get(providerId)
    if (attempt?.resolvePrompt === undefined)
      throw new Error('当前没有等待输入的登录步骤')
    attempt.resolvePrompt(value)
    return this.oauthStatusOf(providerId)
  }

  async oauthCancel(providerId: string): Promise<OAuthStatusView> {
    await this.start()
    const attempt = oauthAttempts.get(providerId)
    if (attempt !== undefined && (attempt.state === 'running' || attempt.state === 'prompt')) {
      attempt.rejectPrompt?.(new Error('已取消登录'))
      attempt.controller.abort(new Error('已取消登录'))
      attempt.state = 'cancelled'
      attempt.prompt = undefined
    }
    return this.oauthStatusOf(providerId)
  }

  async oauthSignOut(providerId: string): Promise<OAuthStatusView> {
    await this.start()
    if (!isOAuthProviderId(providerId))
      throw new Error('该服务商不使用 OAuth 登录')
    const routeKey = providerRouteKey(providerId, this.store.current.providers[providerId])
    const key = oauthCredentialKey(routeKey) as CredentialKey
    const attempt = oauthAttempts.get(providerId)
    if (attempt !== undefined && (attempt.state === 'running' || attempt.state === 'prompt')) {
      attempt.rejectPrompt?.(new Error('已断开登录'))
      attempt.controller.abort(new Error('已断开登录'))
    }
    oauthAttempts.delete(providerId)
    await this.ctx.credentials.deleteRecord(key)
    await this.syncChatProfile(providerId)
    return this.oauthStatusOf(providerId)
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
  async oauthStatus(providerId: string): Promise<OAuthStatusView> {
    return (await activeRuntime()).oauthStatus(providerId)
  },
  async oauthStart(providerId: string): Promise<OAuthStatusView> {
    return (await activeRuntime()).oauthStart(providerId)
  },
  async oauthAnswer(providerId: string, value: string): Promise<OAuthStatusView> {
    return (await activeRuntime()).oauthAnswer(providerId, value)
  },
  async oauthCancel(providerId: string): Promise<OAuthStatusView> {
    return (await activeRuntime()).oauthCancel(providerId)
  },
  async oauthSignOut(providerId: string): Promise<OAuthStatusView> {
    return (await activeRuntime()).oauthSignOut(providerId)
  },
  async createCustomProvider(input: CreateCustomProviderInput): Promise<ClientStateView> {
    return (await activeRuntime()).createCustomProvider(input)
  },
  async clearRemoteModels(providerId: string): Promise<ClientStateView> {
    return (await activeRuntime()).clearRemoteModels(providerId)
  },
  async updateCustomProvider(providerId: string, patch: UpdateCustomProviderInput): Promise<ClientStateView> {
    return (await activeRuntime()).updateCustomProvider(providerId, patch)
  },
  async deleteCustomProvider(providerId: string): Promise<ClientStateView> {
    return (await activeRuntime()).deleteCustomProvider(providerId)
  },
  async resetModels(providerId: string): Promise<ClientStateView> {
    return (await activeRuntime()).resetModels(providerId)
  },
  async checkProvider(providerId: string): Promise<ProviderCheckResult> {
    return (await activeRuntime()).checkProvider(providerId)
  },
  async fetchProviderModels(providerId: string): Promise<ProviderFetchResult> {
    return (await activeRuntime()).fetchProviderModels(providerId)
  },
})
