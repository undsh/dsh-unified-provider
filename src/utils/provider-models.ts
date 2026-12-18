import type { CatalogModel, ProviderState } from '../types/provider'
import { catalogModel, modelsOf } from '../catalog/snapshot'

export function providerModels(providerId: string, userState: ProviderState | undefined): CatalogModel[] {
  const models = new Map<string, CatalogModel>()
  for (const model of modelsOf(providerId))
    models.set(model.id, model)
  for (const model of Object.values(userState?.customModels ?? {})) {
    if (models.has(model.id))
      models.set(model.id, { ...models.get(model.id)!, ...model, providerId })
    else
      models.set(model.id, { ...model, providerId })
  }
  return [...models.values()]
}

export function isModelEnabled(providerState: ProviderState | undefined, model: CatalogModel): boolean {
  return providerState?.modelOverrides?.[model.id]?.enabled ?? model.enabled ?? false
}

export function enabledModels(providerId: string, userState: ProviderState | undefined, type?: string): CatalogModel[] {
  return providerModels(providerId, userState).filter(model => (type === undefined || model.type === type) && isModelEnabled(userState, model))
}

export function customModel(providerId: string, modelId: string): CatalogModel | undefined {
  return catalogModel(providerId, modelId)
}
