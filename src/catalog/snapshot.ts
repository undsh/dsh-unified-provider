import type { CatalogModel, CatalogProvider, CatalogSnapshot, LookupLabels, ModelType } from '../types/provider'
import { LOBE_DEFAULT_MODEL_LIST } from 'model-bank'
import { getDefaultModelProviderList } from 'model-bank/modelProviders'
import labelsJson from './lobehub-labels.json'
import descriptions from './lobehub-provider-descriptions.json'
import { TOKENRIVER_DESCRIPTIONS, TOKENRIVER_MODELS, TOKENRIVER_PROVIDER } from './tokenriver'

const EXCLUDED = new Set(['lobehub', 'lobebase'])

const providers = [
  ...(getDefaultModelProviderList() as unknown as CatalogProvider[]).filter(provider => !EXCLUDED.has(provider.id)),
  TOKENRIVER_PROVIDER,
].map(provider => ({ ...provider, enabled: provider.id === 'deepseek' }))
const providerIds = new Set(providers.map(provider => provider.id))
const models = [
  ...(LOBE_DEFAULT_MODEL_LIST as unknown as CatalogModel[]).filter(model => providerIds.has(model.providerId)),
  ...TOKENRIVER_MODELS,
]

const localizedDescriptions = descriptions as unknown as CatalogSnapshot['providerDescriptions']
const snapshot: CatalogSnapshot = {
  source: {
    repo: 'https://github.com/lobehub/lobehub/tree/main/packages/model-bank',
    commit: 'npm:model-bank',
    generatedAt: new Date().toISOString(),
  },
  excluded: [...EXCLUDED],
  providers,
  models,
  providerDescriptions: {
    zh: { ...localizedDescriptions.zh, tokenriver: TOKENRIVER_DESCRIPTIONS.zh },
    en: { ...localizedDescriptions.en, tokenriver: TOKENRIVER_DESCRIPTIONS.en },
  },
}

export const CATALOG = snapshot
export const LABELS = labelsJson as unknown as LookupLabels

const types: Record<string, number> = {}
for (const model of models)
  types[String(model.type)] = (types[String(model.type)] ?? 0) + 1

export const SNAPSHOT_META = {
  commit: 'npm:model-bank',
  providers: providers.length,
  models: models.length,
  types,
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
