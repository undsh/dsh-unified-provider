export type GetApiUnifiedProviderCatalogResponse = unknown
export type GetApiUnifiedProviderStateResponse = unknown
export type PostApiUnifiedProviderProvidersEnabledResponse = unknown
export type PostApiUnifiedProviderProvidersConfigResponse = unknown
export type PostApiUnifiedProviderProvidersApiKeyResponse = unknown
export type PostApiUnifiedProviderModelsEnabledResponse = unknown
export type PostApiUnifiedProviderModelsSaveResponse = unknown
export type PostApiUnifiedProviderModelsDeleteResponse = unknown
export type PostApiUnifiedProviderProvidersCheckResponse = unknown
export type PostApiUnifiedProviderModelsFetchResponse = unknown
export type PostApiUnifiedProviderProvidersCreateResponse = unknown
export type PostApiUnifiedProviderProvidersOauthResponse = unknown

export interface PostApiUnifiedProviderProvidersEnabledBody {
  providerId: string
  enabled: false | true
}
export interface PostApiUnifiedProviderProvidersConfigBody {
  providerId: string
  patch: { [key: string]: unknown }
}
export interface PostApiUnifiedProviderProvidersApiKeyBody {
  providerId: string
  value: null | string
}
export interface PostApiUnifiedProviderModelsEnabledBody {
  providerId: string
  modelId: string
  enabled: false | true
}
export interface PostApiUnifiedProviderModelsSaveBody {
  providerId: string
  modelId: string
  create: false | true
  patch: { [key: string]: unknown }
}
export interface PostApiUnifiedProviderModelsDeleteBody {
  providerId: string
  modelId: string
}
export interface PostApiUnifiedProviderProvidersCheckBody {
  providerId: string
}
export interface PostApiUnifiedProviderModelsFetchBody {
  providerId: string
}
export interface PostApiUnifiedProviderProvidersCreateBody {
  id: string
  name?: undefined | string
  description?: undefined | string
  logo?: undefined | string
  sdkType: string
  baseURL: string
  apiKey?: undefined | string
}
export interface PostApiUnifiedProviderProvidersOauthBody {
  providerId: string
  action: string
  value?: undefined | string
}
