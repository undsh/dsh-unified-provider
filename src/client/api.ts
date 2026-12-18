import type { CatalogSnapshot, LookupLabels, UnifiedProviderState } from '../types/provider'
import {
  getApiUnifiedProviderCatalog,
  getApiUnifiedProviderState,
  postApiUnifiedProviderModelsClearRemote,
  postApiUnifiedProviderModelsDelete,
  postApiUnifiedProviderModelsEnabled,
  postApiUnifiedProviderModelsFetch,
  postApiUnifiedProviderModelsReset,
  postApiUnifiedProviderModelsSave,
  postApiUnifiedProviderProvidersApiKey,
  postApiUnifiedProviderProvidersCheck,
  postApiUnifiedProviderProvidersConfig,
  postApiUnifiedProviderProvidersCreate,
  postApiUnifiedProviderProvidersDelete,
  postApiUnifiedProviderProvidersEnabled,
  postApiUnifiedProviderProvidersOauth,
  postApiUnifiedProviderProvidersUpdate,
} from './apis/index'

export interface CatalogPayload {
  snapshot: CatalogSnapshot
  labels: LookupLabels
  meta: { commit: string, providers: number, models: number, types: Record<string, number> }
}

export interface CredentialView {
  configured: boolean
  writable: boolean
  source?: string
  masked?: string
}

export interface ClientStatePayload {
  state: UnifiedProviderState
  credentials: Record<string, CredentialView>
}

export interface ProviderCheckResult {
  ok: boolean
  error?: string
}

export interface ProviderFetchResult extends ClientStatePayload {
  added: number
  total: number
}

export interface OAuthStatusView {
  providerId: string
  state: 'idle' | 'running' | 'prompt' | 'authorized' | 'failed' | 'cancelled'
  signedIn: boolean
  available: boolean
  message?: string
  url?: string
  code?: string
  prompt?: { kind: 'text' | 'secret' | 'select', message: string, placeholder?: string, options?: readonly { id: string, label: string, description?: string }[] }
  error?: string
}

export interface UpdateCustomProviderInput {
  name?: string
  description?: string | null
  logo?: string | null
  sdkType?: string
}

export interface CreateCustomProviderInput {
  id: string
  name?: string
  description?: string
  logo?: string
  sdkType: string
  baseURL: string
  apiKey?: string
}

function apiError(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return undefined
  const record = value as Record<string, unknown>
  if (typeof record.status === 'number' && record.status >= 400 && typeof record.message === 'string')
    return record.message
  return undefined
}

export async function readResult<T>(promise: Promise<unknown>): Promise<T> {
  const value = await promise
  const error = apiError(value)
  if (error !== undefined)
    throw new Error(error)
  return value as T
}

export function fetchCatalog(signal?: AbortSignal): Promise<CatalogPayload> {
  return readResult<CatalogPayload>(getApiUnifiedProviderCatalog(signal === undefined ? undefined : { signal }))
}

export function fetchClientState(signal?: AbortSignal): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(getApiUnifiedProviderState(signal === undefined ? undefined : { signal }))
}

export function setProviderEnabledRequest(providerId: string, enabled: boolean): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderProvidersEnabled({ providerId, enabled }))
}

export function updateProviderConfigRequest(providerId: string, patch: Record<string, unknown>): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderProvidersConfig({ providerId, patch }))
}

export function setProviderApiKeyRequest(providerId: string, value: string | null): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderProvidersApiKey({ providerId, value }))
}

export function setModelEnabledRequest(providerId: string, modelId: string, enabled: boolean): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderModelsEnabled({ providerId, modelId, enabled }))
}

export function saveModelRequest(providerId: string, modelId: string, create: boolean, patch: Record<string, unknown>): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderModelsSave({ providerId, modelId, create, patch }))
}

export function deleteModelRequest(providerId: string, modelId: string): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderModelsDelete({ providerId, modelId }))
}

export function checkProviderRequest(providerId: string): Promise<ProviderCheckResult> {
  return readResult<ProviderCheckResult>(postApiUnifiedProviderProvidersCheck({ providerId }))
}

export function fetchProviderModelsRequest(providerId: string): Promise<ProviderFetchResult> {
  return readResult<ProviderFetchResult>(postApiUnifiedProviderModelsFetch({ providerId }))
}

export function clearRemoteModelsRequest(providerId: string): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderModelsClearRemote({ providerId }))
}

export function resetModelsRequest(providerId: string): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderModelsReset({ providerId }))
}

export function createCustomProviderRequest(input: CreateCustomProviderInput): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderProvidersCreate(input))
}

export function updateCustomProviderRequest(providerId: string, patch: UpdateCustomProviderInput): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderProvidersUpdate({ providerId, ...patch }))
}

export function deleteCustomProviderRequest(providerId: string): Promise<ClientStatePayload> {
  return readResult<ClientStatePayload>(postApiUnifiedProviderProvidersDelete({ providerId }))
}

export function oauthRequest(providerId: string, action: 'status' | 'start' | 'answer' | 'cancel' | 'sign-out', value?: string): Promise<OAuthStatusView> {
  return readResult<OAuthStatusView>(postApiUnifiedProviderProvidersOauth({ providerId, action, ...(value === undefined ? {} : { value }) }))
}
