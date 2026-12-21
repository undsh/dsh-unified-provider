import type { CatalogProvider } from '../types/provider'
import { isOAuthProviderId } from '../lib/oauth-providers'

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

export function supportsProviderHeaders(provider: CatalogProvider): boolean {
  return provider.id !== 'deepseek' && provider.id !== 'neartoken' && !isOAuthProviderId(provider.id) && provider.settings?.authType !== 'oauthDeviceFlow' && protocolForProvider(provider) !== undefined
}
