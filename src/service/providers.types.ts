import type { UnifiedProviderState } from '../types/provider'

export interface CredentialStateView {
  configured: boolean
  writable: boolean
  source?: string
  masked?: string
}

export interface ClientStateView {
  state: UnifiedProviderState
  credentials: Record<string, CredentialStateView>
}

export interface ProviderCheckResult {
  ok: boolean
  error?: string
}

export interface ProviderFetchResult extends ClientStateView {
  added: number
  total: number
}

export interface ProviderConfigPatch {
  baseURL?: string | null
  checkModel?: string | null
  fetchOnClient?: boolean | null
  enableResponseApi?: boolean | null
  headers?: Record<string, string> | null
  [key: string]: unknown
}
