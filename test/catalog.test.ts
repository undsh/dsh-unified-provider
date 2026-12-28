import { describe, expect, it } from 'vitest'
import { CATALOG, modelsOf, providerOf, SNAPSHOT_META } from '../src/catalog/snapshot'
import { isProviderEnabled } from '../src/client/data'
import { nearTokenProvider } from '../src/lib/neartoken'
import { emptyState } from '../src/storage/state-store'

describe('provider defaults', () => {
  const providers = [nearTokenProvider(), ...CATALOG.providers]

  it('enables only NearToken and DeepSeek without saved choices', () => {
    const state = emptyState()
    expect(providers.filter(provider => isProviderEnabled(provider, state)).map(provider => provider.id).sort()).toEqual(['deepseek', 'neartoken'])
  })

  it('keeps explicit opt-outs and opt-ins over the defaults', () => {
    const state = emptyState()
    state.providers.neartoken = { enabled: false }
    state.providers.deepseek = { enabled: false }
    state.providers.openai = { enabled: true }
    expect(providers.filter(provider => isProviderEnabled(provider, state)).map(provider => provider.id)).toEqual(['openai'])
  })
})

describe('lobehub static catalog', () => {
  it('contains the official shared catalog without LobeHub branded providers', () => {
    expect(CATALOG.providers).toHaveLength(91)
    expect(CATALOG.models).toHaveLength(1982)
    expect(SNAPSHOT_META.providers).toBe(91)
    expect(SNAPSHOT_META.models).toBe(1982)
    expect(CATALOG.providers.some(provider => provider.id === 'lobehub' || provider.id === 'lobebase')).toBe(false)
    expect(CATALOG.models.some(model => model.providerId === 'lobehub' || model.providerId === 'lobebase')).toBe(false)
    expect(providerOf('openai')?.name).toBe('OpenAI')
    expect(modelsOf('openai').length).toBeGreaterThan(0)
  })

  it('includes the TokenRiver preset with its DeepSeek V4.1 Flash 1214 model', () => {
    expect(providerOf('tokenriver')?.name).toBe('TokenRiver')
    expect(providerOf('tokenriver')?.enabled).toBe(false)
    expect(modelsOf('tokenriver').map(model => model.id)).toEqual(['deepseek-v4.1-flash-1214'])
    expect(CATALOG.providerDescriptions.zh.tokenriver).toContain('TokenRiver')
    expect(CATALOG.providerDescriptions.en.tokenriver).toContain('TokenRiver')
  })

  it('represents all nine model types and keeps unique provider/model ids', () => {
    const types = new Set(CATALOG.models.map(model => model.type))
    expect([...types].sort()).toEqual(['asr', 'chat', 'decision', 'embedding', 'image', 'realtime', 'text2music', 'tts', 'video'])
    const providerIds = CATALOG.providers.map(provider => provider.id)
    expect(new Set(providerIds).size).toBe(providerIds.length)
    const keys = CATALOG.models.map(model => `${model.providerId}/${model.id}`)
    expect(new Set(keys).size).toBe(keys.length)
    for (const model of CATALOG.models)
      expect(providerIds).toContain(model.providerId)
  })

  it('localizes provider descriptions for both shipped languages', () => {
    expect(CATALOG.providerDescriptions.zh.openai).toContain('OpenAI')
    expect(CATALOG.providerDescriptions.en.openai).toContain('OpenAI')
    expect(CATALOG.providerDescriptions.zh.openai).not.toBe(CATALOG.providerDescriptions.en.openai)
  })
})
