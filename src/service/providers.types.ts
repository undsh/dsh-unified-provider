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

export interface CreateCustomProviderInput {
  id: string
  name?: string
  description?: string
  logo?: string
  sdkType: string
  baseURL: string
  apiKey?: string
}

export interface OAuthPromptView {
  kind: 'text' | 'secret' | 'select'
  message: string
  placeholder?: string
  options?: readonly { id: string, label: string, description?: string }[]
}

export interface OAuthStatusView {
  providerId: string
  state: 'idle' | 'running' | 'prompt' | 'authorized' | 'failed' | 'cancelled'
  signedIn: boolean
  available: boolean
  message?: string
  url?: string
  code?: string
  prompt?: OAuthPromptView
  error?: string
}

export interface UpdateCustomProviderInput {
  name?: string
  description?: string | null
  logo?: string | null
  sdkType?: string
}
