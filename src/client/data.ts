import type { CatalogModel, CatalogProvider, ProviderState, UnifiedProviderState } from '../types/provider'
import type { CredentialView } from './api'

export const LOCAL_PROVIDER_IDS = new Set(['ollama', 'lmstudio', 'unsloth', 'vllm', 'xinference', 'comfyui'])

export function providerNeedsKey(provider: CatalogProvider): boolean {
  if (provider.settings?.authType === 'oauthDeviceFlow')
    return false
  if (provider.settings?.sdkType === 'ollama')
    return false
  return !LOCAL_PROVIDER_IDS.has(provider.id)
}

export function isProviderEnabled(provider: CatalogProvider, state: UnifiedProviderState): boolean {
  const value = state.providers[provider.id]?.enabled
  return value === undefined ? provider.enabled === true : value
}

export function providerModels(providerId: string, catalogModels: readonly CatalogModel[], state: UnifiedProviderState): CatalogModel[] {
  const list = new Map<string, CatalogModel>()
  for (const model of catalogModels) {
    if (model.providerId === providerId)
      list.set(model.id, model)
  }
  for (const model of Object.values(state.providers[providerId]?.customModels ?? {})) {
    list.set(model.id, { ...(list.get(model.id) ?? {}), ...model, providerId } as CatalogModel)
  }
  return [...list.values()]
}

export function isModelEnabled(providerState: ProviderState | undefined, model: CatalogModel): boolean {
  return providerState?.modelOverrides?.[model.id]?.enabled ?? model.enabled ?? false
}

export function credentialOf(providerId: string, credentials: Record<string, CredentialView>): CredentialView {
  return credentials[providerId] ?? { configured: false, writable: false }
}

export function customProviderIds(state: UnifiedProviderState): string[] {
  return Object.keys(state.providers).filter(id => state.providers[id]?.customProvider !== undefined)
}
