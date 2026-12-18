import { describe, expect, it } from 'vitest'
import { CATALOG, modelsOf, providerOf, SNAPSHOT_META } from '../src/catalog/snapshot'

describe('lobehub static catalog', () => {
  it('contains the official shared catalog without LobeHub branded providers', () => {
    expect(CATALOG.providers).toHaveLength(90)
    expect(CATALOG.models).toHaveLength(1981)
    expect(SNAPSHOT_META.providers).toBe(90)
    expect(SNAPSHOT_META.models).toBe(1981)
    expect(CATALOG.providers.some(provider => provider.id === 'lobehub' || provider.id === 'lobebase')).toBe(false)
    expect(CATALOG.models.some(model => model.providerId === 'lobehub' || model.providerId === 'lobebase')).toBe(false)
    expect(providerOf('openai')?.name).toBe('OpenAI')
    expect(modelsOf('openai').length).toBeGreaterThan(0)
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
