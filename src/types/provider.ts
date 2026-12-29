import type { JsonValue } from '@deepseek-ai/dsh-util-values'

export const MODEL_TYPES = [
  'chat',
  'image',
  'video',
  'embedding',
  'asr',
  'tts',
  'text2music',
  'realtime',
  'decision',
] as const

export type ModelType = typeof MODEL_TYPES[number]

export interface CatalogModel {
  id: string
  providerId: string
  type: ModelType | string
  displayName: string
  description?: JsonValue
  enabled?: boolean
  abilities?: Record<string, JsonValue>
  contextWindowTokens?: number
  maxOutput?: number
  reasoningEfforts?: false | null | Record<string, string | null>
  maxDimension?: number
  releasedAt?: string
  knowledgeCutoff?: string
  pricing?: JsonValue
  settings?: Record<string, JsonValue>
  parameters?: JsonValue
  voices?: JsonValue
  [key: string]: JsonValue | undefined
}

export interface CatalogProvider {
  id: string
  name: string
  description: JsonValue
  enabled?: boolean
  url?: JsonValue
  apiKeyUrl?: JsonValue
  modelsUrl?: JsonValue
  checkModel?: string
  settings?: Record<string, JsonValue>
  [key: string]: JsonValue | undefined
}

/** A provider whose DSH route belongs to another plugin instead of the model-bank catalog. */
export interface ExternalProvider extends CatalogProvider {
  plugin: string
}

export interface CatalogSnapshot {
  source: {
    repo: string
    commit: string
    generatedAt: string
  }
  excluded: string[]
  providers: CatalogProvider[]
  models: CatalogModel[]
  providerDescriptions: {
    zh: Record<string, string>
    en: Record<string, string>
  }
}

export interface LookupLabels {
  zh: Record<string, string>
  en: Record<string, string>
}

export type Locale = 'zh' | 'en'

export interface ProviderConfigState {
  baseURL?: string
  checkModel?: string
  enableResponseApi?: boolean
  headers?: Record<string, JsonValue>
  /** Provider-specific non-secret configuration (shared fields plus established names). */
  [key: string]: JsonValue | undefined
}

export interface ModelOverride {
  enabled?: boolean
  [key: string]: JsonValue | undefined
}

export interface CustomProviderDefinition {
  name: string
  description?: string
  logo?: string
  sdkType: string
  /** Original DSH provider route when imported from official llm-pi-ai settings. */
  importedFromDsh?: boolean
}

export interface ProviderState {
  /** Omitted follows the catalog default; custom providers default to false unless set. */
  enabled?: boolean
  /** DSH llm-pi-ai provider key used for chat. Omitted uses the owned lobe-<id> key. */
  routeKey?: string
  /** Credential reference for the provider's main API key. Omitted derives one from the id. */
  apiKeyRef?: string
  /** Additional secret-field references for providers with more than one credential (for example Bedrock). */
  credentialRefs?: Record<string, string>
  config?: ProviderConfigState
  /** User enable/disable decisions per catalog model. Omitted follows the catalog default. */
  modelOverrides?: Record<string, ModelOverride>
  /** Models created or fetched for this provider (all model types). */
  customModels?: Record<string, CatalogModel>
  /** Provider exists in the static catalog. */
  imported?: boolean
  customProvider?: CustomProviderDefinition
  updatedAt?: string
}

export interface ImportedProfileState {
  routeKey: string
  providerId: string
  importedAt: string
}

export interface UnifiedProviderState {
  version: 1
  providers: Record<string, ProviderState>
  importedProfiles: Record<string, ImportedProfileState>
  createdAt: string
  updatedAt: string
}

export interface CredentialStatus {
  configured: boolean
  writable: boolean
  source?: string
  masked?: string
}

export interface ProviderRuntimeView {
  enabled: boolean
  routeKey: string
  apiKeyRef: string
  registered: boolean
  credential: CredentialStatus
}

export interface ProviderView extends ProviderRuntimeView {
  id: string
  effectiveState: ProviderState | undefined
}

export type ProviderPatch = Partial<Pick<ProviderState, 'enabled' | 'config' | 'modelOverrides' | 'customModels' | 'routeKey' | 'apiKeyRef' | 'customProvider'>> & {
  apiKey?: string | null
}

export interface ProviderModelView extends CatalogModel {
  userId: string
  source: 'builtin' | 'custom' | 'imported'
}

export interface UiBootstrap {
  state: UnifiedProviderState
  credentials: Record<string, CredentialStatus>
  registered: string[]
}

export type CatalogProviderView = CatalogProvider & {
  descriptionLocalized: Record<Locale, string>
}
