import { describe, expect, it } from 'vitest'
import { providerOf } from '../src/catalog/snapshot'
import { buildChatProfile, chatDirectoryEntries } from '../src/service/llm-profiles'

describe('pi-ai chat profile projection', () => {
  it('builds an OpenAI chat profile with its enabled chat models', () => {
    const provider = providerOf('openai')!
    const profile = buildChatProfile(provider, { enabled: true, apiKeyRef: 'MY_OPENAI_KEY' })
    expect(profile?.api).toBe('openai-completions')
    expect(profile?.baseURL).toBe('https://api.openai.com/v1')
    expect(profile?.apiKeyEnv).toBe('MY_OPENAI_KEY')
    expect(profile?.models?.length).toBeGreaterThan(0)
    expect(profile?.models?.every(model => typeof model.id === 'string' && model.id.length > 0)).toBe(true)
    expect(profile?.models?.every(model => model.input?.includes('text'))).toBe(true)
  })

  it('does not project a provider with no default endpoint until the user supplies one', () => {
    const provider = providerOf('opencodezen')!
    expect(buildChatProfile(provider, { enabled: true })).toBeUndefined()
    expect(buildChatProfile(provider, { enabled: true, config: { baseURL: 'https://opencode.example/v1' } })).toBeDefined()
  })

  it('exposes independent, declared configurable chat routes', () => {
    const entries = chatDirectoryEntries(id => `lobe-${id}`)
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.every(entry => entry.provider.startsWith('lobe-'))).toBe(true)
    expect(entries.every(entry => entry.settingsNs === 'llm-pi-ai')).toBe(true)
    expect(entries.every(entry => entry.settingsPath[0] === 'providers')).toBe(true)
    expect(entries.find(entry => entry.provider === 'lobe-openai')).toMatchObject({ displayName: 'OpenAI', declared: true })
  })
})
