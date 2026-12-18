/*
 * @title index
 * @swagger 2.0
 * @version 0.0.0
 */

import type * as Types from './index.type'

/** @method get */
export async function getApiUnifiedProviderCatalog(config?: RequestInit) {
  const response = await fetch('/api/unified-provider/catalog', {
    ...config,
  })
  return response.json() as Promise<Types.GetApiUnifiedProviderCatalogResponse>
}

/** @method get */
export async function getApiUnifiedProviderState(config?: RequestInit) {
  const response = await fetch('/api/unified-provider/state', {
    ...config,
  })
  return response.json() as Promise<Types.GetApiUnifiedProviderStateResponse>
}

/** @method post */
export async function postApiUnifiedProviderProvidersEnabled(body: Types.PostApiUnifiedProviderProvidersEnabledBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/providers/enabled', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderProvidersEnabledResponse>
}

/** @method post */
export async function postApiUnifiedProviderProvidersConfig(body: Types.PostApiUnifiedProviderProvidersConfigBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/providers/config', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderProvidersConfigResponse>
}

/** @method post */
export async function postApiUnifiedProviderProvidersApiKey(body: Types.PostApiUnifiedProviderProvidersApiKeyBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/providers/api-key', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderProvidersApiKeyResponse>
}

/** @method post */
export async function postApiUnifiedProviderModelsEnabled(body: Types.PostApiUnifiedProviderModelsEnabledBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/models/enabled', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderModelsEnabledResponse>
}

/** @method post */
export async function postApiUnifiedProviderModelsSave(body: Types.PostApiUnifiedProviderModelsSaveBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/models/save', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderModelsSaveResponse>
}

/** @method post */
export async function postApiUnifiedProviderModelsDelete(body: Types.PostApiUnifiedProviderModelsDeleteBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/models/delete', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderModelsDeleteResponse>
}

/** @method post */
export async function postApiUnifiedProviderProvidersCheck(body: Types.PostApiUnifiedProviderProvidersCheckBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/providers/check', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderProvidersCheckResponse>
}

/** @method post */
export async function postApiUnifiedProviderModelsFetch(body: Types.PostApiUnifiedProviderModelsFetchBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/models/fetch', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderModelsFetchResponse>
}

/** @method post */
export async function postApiUnifiedProviderProvidersCreate(body: Types.PostApiUnifiedProviderProvidersCreateBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/providers/create', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderProvidersCreateResponse>
}

/** @method post */
export async function postApiUnifiedProviderProvidersOauth(body: Types.PostApiUnifiedProviderProvidersOauthBody, config?: RequestInit) {
  const response = await fetch('/api/unified-provider/providers/oauth', {
    headers: { 'Content-Type': 'application/json' },
    method: 'post',
    body: JSON.stringify(body),
    ...config,
  })
  return response.json() as Promise<Types.PostApiUnifiedProviderProvidersOauthResponse>
}
