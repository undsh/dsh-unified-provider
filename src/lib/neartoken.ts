import type { NearTokenModelsState } from '../types/neartoken'
import type { ExternalProvider } from '../types/provider'

export const NEARTOKEN_PROVIDER_ID = 'neartoken'
export const NEARTOKEN_ROUTE_KEY = 'neartoken'
export const NEARTOKEN_PLUGIN_PACKAGE = 'dsh-neartoken'
export const NEARTOKEN_REPO_URL = 'https://github.com/HuanLinOTO/dsh-neartoken'

export function isNearTokenProvider(providerId: string): boolean {
  return providerId === NEARTOKEN_PROVIDER_ID
}

export function nearTokenProvider(): ExternalProvider {
  return {
    id: NEARTOKEN_PROVIDER_ID,
    name: 'NearToken',
    description: '使用 NearToken 账号登录，直接接入站内对话模型。',
    enabled: true,
    url: NEARTOKEN_REPO_URL,
    plugin: NEARTOKEN_PLUGIN_PACKAGE,
    settings: {
      authType: 'dsh-neartoken',
      plugin: NEARTOKEN_PLUGIN_PACKAGE,
    },
  }
}

export function isNearTokenModelEnabled(state: NearTokenModelsState, modelId: string): boolean {
  return state.enabled.length === 0 || state.enabled.includes(modelId)
}

export function nextNearTokenWhitelist(state: NearTokenModelsState, modelId: string, enabled: boolean): string[] {
  if (!state.models.some(model => model.model === modelId))
    throw new Error(`未知的 NearToken 模型：${modelId}`)
  const all = state.models.map(model => model.model)
  const selected = new Set(state.enabled.length === 0 ? all : state.enabled)
  if (enabled)
    selected.add(modelId)
  else
    selected.delete(modelId)
  const ordered = all.filter(id => selected.has(id))
  return ordered.length === all.length ? [] : ordered
}
