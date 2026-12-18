import type { CatalogProvider } from '../types/provider'
import runtimeJson from '../catalog/lobehub-runtime.json'
import { modelsOf, providerOf } from '../catalog/snapshot'

interface RuntimeInfo {
  folder: string
  baseURL?: string
}

export const PROVIDER_RUNTIME = runtimeJson as unknown as Record<string, RuntimeInfo>

const LOCAL_PROVIDERS = new Set(['ollama', 'lmstudio', 'unsloth', 'vllm', 'xinference', 'comfyui'])

/**
 * The four protocols DSH's pi-ai adapter can put in a user-configurable profile.
 * Providers whose authentication needs a flow the profile cannot express stay
 * configuration-only until a supported DSH adapter seam exists.
 */
export function protocolForProvider(provider: CatalogProvider): string | undefined {
  const sdk = typeof provider.settings?.sdkType === 'string' ? provider.settings.sdkType : undefined
  if (sdk === 'anthropic')
    return 'anthropic-messages'
  if (sdk === 'google')
    return 'google-generative-ai'
  if (sdk === 'openai' || sdk === 'router' || sdk === 'ollama' || sdk === 'huggingface')
    return 'openai-completions'
  if (provider.id === 'openai' || provider.id === 'lmstudio' || provider.id === 'unsloth' || provider.id === 'vllm' || provider.id === 'typesafe' || provider.id === 'vercelaigateway' || provider.id === 'opencodezen' || provider.id === 'opencodecodingplan')
    return 'openai-completions'
  if (provider.id === 'vertexai')
    return 'google-generative-ai'
  return undefined
}

const DEFAULT_BASE_URL_OVERRIDES: Record<string, string> = {
  aihubmix: 'https://aihubmix.com/v1',
  minimax: 'https://api.minimaxi.com/v1',
  moonshot: 'https://api.moonshot.cn/v1',
  ollama: 'http://127.0.0.1:11434/v1',
  zenmux: 'https://zenmux.ai/api/v1',
}

function usablePlaceholder(value: unknown): string | undefined {
  if (typeof value !== 'string')
    return undefined
  const trimmed = value.trim()
  if (!/^https?:\/\//iu.test(trimmed) || /[{}]|\byour\.|example\.com|YOUR_/u.test(trimmed))
    return undefined
  return URL.canParse(trimmed) ? trimmed.replace(/\/+$/u, '') : undefined
}

export function defaultBaseURL(providerId: string): string | undefined {
  const override = DEFAULT_BASE_URL_OVERRIDES[providerId]
  if (override !== undefined)
    return override
  const runtime = PROVIDER_RUNTIME[providerId]?.baseURL
  if (runtime !== undefined)
    return runtime
  const proxyUrl = providerOf(providerId)?.settings?.proxyUrl
  return usablePlaceholder(proxyUrl !== null && typeof proxyUrl === 'object' && !Array.isArray(proxyUrl) ? (proxyUrl as Record<string, unknown>).placeholder : undefined)
}

export function providerRequiresApiKey(providerId: string): boolean {
  return !LOCAL_PROVIDERS.has(providerId)
}

export function providerSupportsChat(providerId: string): boolean {
  return modelsOf(providerId).some(model => model.type === 'chat')
}

export function providerSettings(provider: CatalogProvider): {
  authType?: string
  sdkType?: string
  checkMode?: string
  supportResponsesApi?: boolean
  defaultShowBrowserRequest?: boolean
  disableBrowserRequest?: boolean
  showModelFetcher?: boolean
  showAddNewModel?: boolean
  modelEditable?: boolean
  showDeployName?: boolean
  showChecker?: boolean
  showApiKey?: boolean
} {
  const settings = provider.settings ?? {}
  const string = (key: string): string | undefined => typeof settings[key] === 'string' ? settings[key] : undefined
  const bool = (key: string): boolean | undefined => typeof settings[key] === 'boolean' ? settings[key] : undefined
  return {
    authType: string('authType'),
    sdkType: string('sdkType'),
    checkMode: string('checkMode'),
    supportResponsesApi: bool('supportResponsesApi'),
    defaultShowBrowserRequest: bool('defaultShowBrowserRequest'),
    disableBrowserRequest: bool('disableBrowserRequest'),
    showModelFetcher: bool('showModelFetcher'),
    showAddNewModel: bool('showAddNewModel'),
    modelEditable: bool('modelEditable'),
    showDeployName: bool('showDeployName'),
    showChecker: bool('showChecker'),
    showApiKey: bool('showApiKey'),
  }
}

export function isOAuthProvider(providerId: string): boolean {
  const provider = providerOf(providerId)
  return provider !== undefined && providerSettings(provider).authType === 'oauthDeviceFlow'
}
