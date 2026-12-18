import type { NearTokenModelsState } from '../src/types/neartoken'
import { describe, expect, it } from 'vitest'
import { providerOf } from '../src/catalog/snapshot'
import {
  isNearTokenModelEnabled,
  isNearTokenProvider,
  NEARTOKEN_PLUGIN_PACKAGE,
  NEARTOKEN_PROVIDER_ID,
  NEARTOKEN_ROUTE_KEY,
  nearTokenProvider,
  nextNearTokenWhitelist,
} from '../src/lib/neartoken'

function modelsState(models: string[], enabled: string[] = []): NearTokenModelsState {
  return {
    models: models.map(model => ({ model, groups: [{ group: 'default' }] })),
    enabled,
    meta: {},
  }
}

describe('nearToken external provider entry', () => {
  it('offers an enabled-by-default provider entry outside the model-bank catalog', () => {
    const provider = nearTokenProvider()
    expect(provider.id).toBe(NEARTOKEN_PROVIDER_ID)
    expect(provider.name).toBe('NearToken')
    expect(provider.enabled).toBe(true)
    expect(provider.plugin).toBe(NEARTOKEN_PLUGIN_PACKAGE)
    expect(provider.settings?.plugin).toBe(NEARTOKEN_PLUGIN_PACKAGE)
    expect(NEARTOKEN_ROUTE_KEY).toBe('neartoken')
    expect(isNearTokenProvider('neartoken')).toBe(true)
    expect(isNearTokenProvider('openai')).toBe(false)
    expect(providerOf('neartoken')).toBeUndefined()
  })
})

describe('nearToken model whitelist', () => {
  it('treats an empty whitelist as every model enabled', () => {
    const state = modelsState(['a', 'b', 'c'])
    expect(isNearTokenModelEnabled(state, 'a')).toBe(true)
    expect(isNearTokenModelEnabled(state, 'c')).toBe(true)
  })

  it('materializes all-but-one when disabling a model under the empty whitelist', () => {
    const state = modelsState(['a', 'b', 'c'])
    expect(nextNearTokenWhitelist(state, 'b', false)).toEqual(['a', 'c'])
  })

  it('restores the empty all-model whitelist when the last hidden model is re-enabled', () => {
    const state = modelsState(['a', 'b', 'c'], ['a', 'c'])
    expect(nextNearTokenWhitelist(state, 'b', true)).toEqual([])
  })

  it('keeps catalog order when toggling under an explicit whitelist', () => {
    const state = modelsState(['a', 'b', 'c'], ['c'])
    expect(nextNearTokenWhitelist(state, 'a', true)).toEqual(['a', 'c'])
    expect(nextNearTokenWhitelist(state, 'a', false)).toEqual(['c'])
  })

  it('rejects a model that the site catalog does not offer', () => {
    const state = modelsState(['a'])
    expect(() => nextNearTokenWhitelist(state, 'missing', false)).toThrow('未知的 NearToken 模型')
  })
})
