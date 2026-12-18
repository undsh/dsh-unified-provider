import type { CatalogModel, CatalogProvider, CatalogSnapshot, LookupLabels, ModelType } from '../types/provider'
import metaJson from './lobehub-catalog-meta.json'
import catalogJson from './lobehub-catalog.json'
import labelsJson from './lobehub-labels.json'

export const CATALOG = catalogJson as unknown as CatalogSnapshot
export const LABELS = labelsJson as unknown as LookupLabels
export const SNAPSHOT_META = metaJson as unknown as {
  commit: string
  providers: number
  models: number
  types: Record<string, number>
}

const providerIndex = new Map<string, CatalogProvider>(CATALOG.providers.map(provider => [provider.id, provider]))
const modelIndex = new Map<string, CatalogModel[]>()
for (const model of CATALOG.models) {
  const list = modelIndex.get(model.providerId)
  if (list === undefined)
    modelIndex.set(model.providerId, [model])
  else
    list.push(model)
}
const modelById = new Map<string, CatalogModel>()
for (const model of CATALOG.models)
  modelById.set(`${model.providerId}/${model.id}`, model)

export function providerOf(id: string): CatalogProvider | undefined {
  return providerIndex.get(id)
}

export function catalogProviderIds(): string[] {
  return CATALOG.providers.map(provider => provider.id)
}

export function catalogProviders(): readonly CatalogProvider[] {
  return CATALOG.providers
}

export function catalogModels(): readonly CatalogModel[] {
  return CATALOG.models
}

export function modelsOf(providerId: string): readonly CatalogModel[] {
  return modelIndex.get(providerId) ?? []
}

export function catalogModel(providerId: string, modelId: string): CatalogModel | undefined {
  return modelById.get(`${providerId}/${modelId}`)
}

export function providerDescription(id: string, locale: string, fallback = ''): string {
  const table = locale === 'zh' ? CATALOG.providerDescriptions.zh : CATALOG.providerDescriptions.en
  return table[id] ?? fallback
}

export function label(locale: string, key: string, fallback = ''): string {
  const table = locale === 'zh' ? LABELS.zh : LABELS.en
  return table[key] ?? fallback
}

export function isModelType(value: unknown): value is ModelType {
  return typeof value === 'string' && [
    'chat',
    'image',
    'video',
    'embedding',
    'asr',
    'tts',
    'text2music',
    'realtime',
    'decision',
  ].includes(value)
}

export function providerHasChatModels(id: string): boolean {
  return modelsOf(id).some(model => model.type === 'chat')
}
