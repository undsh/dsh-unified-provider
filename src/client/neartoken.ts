import type { BeginNearTokenAuthorization, NearTokenModelsState, NearTokenStatus } from '../types/neartoken'

export const NEARTOKEN_STATUS_PATH = '/neartoken/status'
export const NEARTOKEN_AUTHORIZE_PATH = '/neartoken/authorize'
export const NEARTOKEN_CANCEL_PATH = '/neartoken/cancel'
export const NEARTOKEN_OPEN_PATH = '/neartoken/open'
export const NEARTOKEN_LOGOUT_PATH = '/neartoken/logout'
export const NEARTOKEN_MODELS_PATH = '/neartoken/models'

export interface NearTokenSummary {
  installed: boolean
  configured: boolean
}

export class NearTokenUnavailableError extends Error {
  constructor(message = 'dsh-neartoken 插件未安装或未启用') {
    super(message)
    this.name = 'NearTokenUnavailableError'
  }
}

async function failureOf(response: Response): Promise<string | undefined> {
  try {
    const body = await response.json() as { message?: unknown, error?: unknown }
    for (const candidate of [body?.message, body?.error]) {
      if (typeof candidate === 'string' && candidate.length > 0)
        return candidate
    }
  }
  catch {
    // An empty or non-JSON refusal has only its status code to report.
  }
  return undefined
}

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: {
        accept: 'application/json',
        ...(init?.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...init?.headers,
      },
    })
  }
  catch (cause) {
    throw new Error(`无法连接 NearToken 插件接口：${cause instanceof Error ? cause.message : String(cause)}`)
  }
  if (!response.ok) {
    const message = await failureOf(response)
    if (response.status === 404 || response.status === 405)
      throw new NearTokenUnavailableError(message)
    throw new Error(message ?? `NearToken 接口返回 HTTP ${response.status}`)
  }
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  if (!contentType.includes('application/json')) {
    try {
      await response.body?.cancel()
    }
    catch {
      await response.text().catch(() => undefined)
    }
    throw new NearTokenUnavailableError()
  }
  try {
    return await response.json() as T
  }
  catch (cause) {
    throw new Error(`NearToken 接口返回了无效 JSON：${cause instanceof Error ? cause.message : String(cause)}`)
  }
}

export function fetchNearTokenStatus(): Promise<NearTokenStatus> {
  return readJson<NearTokenStatus>(NEARTOKEN_STATUS_PATH)
}

export function beginNearTokenAuthorization(): Promise<BeginNearTokenAuthorization> {
  return readJson<BeginNearTokenAuthorization>(NEARTOKEN_AUTHORIZE_PATH, { method: 'POST', body: '{}' })
}

export function cancelNearTokenAuthorization(): Promise<unknown> {
  return readJson<unknown>(NEARTOKEN_CANCEL_PATH, { method: 'POST', body: '{}' })
}

export function openNearTokenBrowser(): Promise<unknown> {
  return readJson<unknown>(NEARTOKEN_OPEN_PATH, { method: 'POST' })
}

export function logoutNearToken(): Promise<unknown> {
  return readJson<unknown>(NEARTOKEN_LOGOUT_PATH, { method: 'POST', body: '{}' })
}

export function fetchNearTokenModels(): Promise<NearTokenModelsState> {
  return readJson<NearTokenModelsState>(NEARTOKEN_MODELS_PATH)
}

export function saveNearTokenModels(enabled: readonly string[]): Promise<unknown> {
  return readJson<unknown>(NEARTOKEN_MODELS_PATH, { method: 'POST', body: JSON.stringify({ enabled }) })
}

export async function probeNearTokenSummary(): Promise<NearTokenSummary | undefined> {
  try {
    const status = await fetchNearTokenStatus()
    return { installed: true, configured: status.configured }
  }
  catch (error) {
    if (error instanceof NearTokenUnavailableError)
      return { installed: false, configured: false }
    return undefined
  }
}
