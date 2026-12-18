/** Wire vocabulary of the dsh-neartoken plugin's settings routes. */
export interface NearTokenVoucher {
  group: string
  groupId: number
  amount: string
}

export interface NearTokenAccountSummary {
  username: string
  displayName: string
  group: string
  balance: string
  used: string
  vouchers?: readonly NearTokenVoucher[]
}

export interface NearTokenPendingAuthorization {
  userCode: string
  verificationUri: string
  verificationUriComplete: string
  expiresAt: number
}

export interface NearTokenStatus {
  configured: boolean
  baseURL: string
  tokenName: string
  account?: NearTokenAccountSummary
  pending?: NearTokenPendingAuthorization
  error?: string
}

export interface NearTokenModelGroup {
  group: string
  ratio?: string
}

export interface NearTokenModelEntry {
  model: string
  groups: readonly NearTokenModelGroup[]
  minRatio?: number
  contextWindow?: number
  maxTokens?: number
  input?: readonly string[]
}

export interface NearTokenModelMeta {
  contextWindow?: number
  maxTokens?: number
  input?: readonly ('text' | 'image')[]
}

export interface NearTokenModelsState {
  models: readonly NearTokenModelEntry[]
  enabled: readonly string[]
  meta: Readonly<Record<string, NearTokenModelMeta>>
}

export type BeginNearTokenAuthorization
  = | { readonly status: 'pending', readonly pending: NearTokenPendingAuthorization }
    | { readonly status: 'failed', readonly message: string }
