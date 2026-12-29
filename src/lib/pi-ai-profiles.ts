import type { Context } from '@deepseek-ai/cordis'
import type { PiAiModelProfile, PiAiProviderProfile } from '@deepseek-ai/dsh-llm-pi-ai'
import type { CatalogModel, CatalogProvider, ProviderState } from '../types/provider'
import { defaultApiKeyRef, providerRouteKey } from '../storage/state-store'
import { publicProviderHeaders } from '../utils/provider-headers'
import { enabledModels } from '../utils/provider-models'
import { protocolForProvider, supportsProviderHeaders } from '../utils/provider-protocol'
import { defaultBaseURL, isOAuthProvider } from './lobehub-adapters'

export interface SettingsProfileRead {
  profiles: Record<string, PiAiProviderProfile>
  revision?: number
}

interface SettingsDescriptorLike {
  ns: string
  value: unknown
  revision: number
}

function descriptorFor(ctx: Context): SettingsDescriptorLike | undefined {
  const settings = ctx.get('settings')
  if (settings === undefined)
    return undefined
  const descriptors = settings.describe() as SettingsDescriptorLike[]
  return descriptors.find(descriptor => descriptor.ns === 'llm-pi-ai')
}

export function readPiAiProfiles(ctx: Context): SettingsProfileRead {
  const descriptor = descriptorFor(ctx)
  if (descriptor === undefined)
    return { profiles: {} }
  const value = descriptor.value
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return { profiles: {}, revision: descriptor.revision }
  const rawProviders = (value as { providers?: unknown }).providers
  if (typeof rawProviders !== 'object' || rawProviders === null || Array.isArray(rawProviders))
    return { profiles: {}, revision: descriptor.revision }
  const profiles = Object.fromEntries(Object.entries(rawProviders).filter(([, value]) => typeof value === 'object' && value !== null && !Array.isArray(value))) as Record<string, PiAiProviderProfile>
  return { profiles, revision: descriptor.revision }
}

export async function writePiAiProfile(ctx: Context, routeKey: string, profile: PiAiProviderProfile): Promise<void> {
  const settings = ctx.get('settings')
  if (settings === undefined)
    throw new Error('设置服务不可用，无法写入 DSH 模型配置')
  for (let attempt = 0; attempt < 3; attempt++) {
    const descriptor = descriptorFor(ctx)
    if (descriptor === undefined)
      throw new Error('找不到 DSH 的 llm-pi-ai 配置')
    try {
      await settings.mutate('llm-pi-ai', [{ op: 'set', path: ['providers', routeKey], value: stripUndefined(profile) }], descriptor.revision)
      return
    }
    catch (error) {
      if (attempt === 2)
        throw error
    }
  }
}

export async function removePiAiProfile(ctx: Context, routeKey: string): Promise<void> {
  const settings = ctx.get('settings')
  if (settings === undefined)
    throw new Error('设置服务不可用，无法删除 DSH 模型配置')
  for (let attempt = 0; attempt < 3; attempt++) {
    const descriptor = descriptorFor(ctx)
    if (descriptor === undefined)
      return
    const current = readPiAiProfiles(ctx).profiles
    if (!(routeKey in current))
      return
    try {
      await settings.mutate('llm-pi-ai', [{ op: 'unset', path: ['providers', routeKey] }], descriptor.revision)
      return
    }
    catch (error) {
      if (attempt === 2)
        throw error
    }
  }
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

const REASONING_LEVELS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const
const DEFAULT_REASONING_EFFORTS = {
  off: null,
  low: 'low',
  medium: 'medium',
  high: 'high',
} as const

export function reasoningEffortsForModel(model: CatalogModel): PiAiModelProfile['reasoningEfforts'] | undefined {
  const stored = model.reasoningEfforts
  if (stored === false)
    return false
  if (stored !== null && typeof stored === 'object' && !Array.isArray(stored)) {
    const efforts: Record<string, string | null> = {}
    let hasEnabled = false
    for (const level of REASONING_LEVELS) {
      const value = stored[level]
      if (level === 'off') {
        if (value === null)
          efforts.off = null
        continue
      }
      if (typeof value === 'string' && value.trim().length > 0) {
        efforts[level] = value.trim()
        hasEnabled = true
      }
    }
    if (hasEnabled)
      return efforts as PiAiModelProfile['reasoningEfforts']
  }
  if (model.abilities?.reasoning === true)
    return { ...DEFAULT_REASONING_EFFORTS } as PiAiModelProfile['reasoningEfforts']
  if (model.abilities?.reasoning === false)
    return false
  return undefined
}

export function mapChatModelToPiAiProfile(model: CatalogModel): PiAiModelProfile {
  const abilities = model.abilities ?? {}
  const input: string[] = ['text']
  if (abilities.vision === true)
    input.push('image')
  const reasoningEfforts = reasoningEffortsForModel(model)
  return {
    id: model.id,
    name: model.displayName,
    ...(typeof model.contextWindowTokens === 'number' ? { contextWindow: model.contextWindowTokens } : {}),
    ...(typeof model.maxOutput === 'number' ? { maxTokens: model.maxOutput } : {}),
    input: input as PiAiModelProfile['input'],
    ...(reasoningEfforts === undefined ? {} : { reasoningEfforts }),
  }
}

export function providerAiProtocol(provider: CatalogProvider, state: ProviderState | undefined): string | undefined {
  const protocol = protocolForProvider(provider)
  if (protocol === 'openai-completions' && state?.config?.enableResponseApi === true)
    return 'openai-responses'
  return protocol
}

export function buildChatProfile(provider: CatalogProvider, state: ProviderState | undefined, fallbackBaseURL?: string): PiAiProviderProfile | undefined {
  if (provider.id === 'deepseek')
    return undefined
  const routeKey = providerRouteKey(provider.id, state)
  const models = enabledModels(provider.id, state, 'chat')
  if (models.length === 0)
    return undefined
  const models_ = models.map(mapChatModelToPiAiProfile)
  if (isOAuthProvider(provider.id)) {
    return {
      displayName: provider.name,
      models: models_,
    }
  }
  const api = providerAiProtocol(provider, state)
  const baseURL = (typeof state?.config?.baseURL === 'string' && state.config.baseURL.length > 0 ? state.config.baseURL : undefined)
    ?? defaultBaseURL(provider.id)
    ?? fallbackBaseURL
  if (api === undefined || baseURL === undefined)
    return undefined
  const apiKeyEnv = typeof state?.apiKeyRef === 'string' && state.apiKeyRef.length > 0 ? state.apiKeyRef : defaultApiKeyRef(routeKey)
  const headers = supportsProviderHeaders(provider) ? publicProviderHeaders(state?.config?.headers) : {}
  return {
    displayName: provider.name,
    ...(Object.keys(headers).length > 0 ? { headers } : {}),
    apiKeyEnv,
    api,
    baseURL,
    models: models_,
  }
}
