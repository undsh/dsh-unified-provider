import { describe, expect, it } from 'vitest'
import { providerOf } from '../src/catalog/snapshot'
import { defaultBaseURL, resolveDefaultBaseURL, routeDefaultBaseURL } from '../src/lib/lobehub-adapters'
import { buildChatProfile, mapChatModelToPiAiProfile, reasoningEffortsForModel } from '../src/lib/pi-ai-profiles'
import { providerRouteKey } from '../src/storage/state-store'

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
    const provider = providerOf('vertexai')!
    expect(buildChatProfile(provider, { enabled: true })).toBeUndefined()
    expect(buildChatProfile(provider, { enabled: true, config: { baseURL: 'https://vertex.example/v1' } })).toBeDefined()
  })

  it('resolves provider defaults for the previously missing OpenAI-compatible endpoints', () => {
    expect(defaultBaseURL('opencodecodingplan')).toBe('https://opencode.ai/zen/go/v1')
    expect(defaultBaseURL('opencodezen')).toBe('https://opencode.ai/zen/v1')
    expect(defaultBaseURL('kimicodingplan')).toBe('https://api.kimi.com/coding')
    expect(defaultBaseURL('minimax')).toBe('https://api.minimaxi.com/v1')
    expect(defaultBaseURL('moonshot')).toBe('https://api.moonshot.cn/v1')
    expect(defaultBaseURL('aihubmix')).toBe('https://aihubmix.com/v1')
    expect(defaultBaseURL('zenmux')).toBe('https://zenmux.ai/api/v1')
    expect(defaultBaseURL('ollama')).toBe('http://127.0.0.1:11434/v1')
  })

  it('resolves a legacy imported route default from DSH configurable providers', () => {
    const configurableProviders = [
      { provider: 'kimi-coding', defaultBaseURL: 'https://api.kimi.com/coding/v1' },
      { provider: 'kimi-coding-alt', defaultBaseURL: '  ' },
    ]
    expect(routeDefaultBaseURL('kimi-coding', configurableProviders)).toBe('https://api.kimi.com/coding/v1')
    expect(routeDefaultBaseURL('kimi-coding-alt', configurableProviders)).toBeUndefined()
    expect(routeDefaultBaseURL('missing-route', configurableProviders)).toBeUndefined()
    expect(resolveDefaultBaseURL('imported-kimi-coding', 'kimi-coding', configurableProviders)).toBe('https://api.kimi.com/coding/v1')
    expect(resolveDefaultBaseURL('openai', 'kimi-coding', configurableProviders)).toBe('https://api.openai.com/v1')
    expect(resolveDefaultBaseURL('imported-kimi-coding', undefined, configurableProviders)).toBeUndefined()
  })

  it('projects an imported legacy provider using its route default base URL', () => {
    const provider = {
      id: 'imported-kimi-coding',
      name: 'kimi-coding',
      description: '',
      settings: { sdkType: 'openai', supportResponsesApi: true },
    }
    const profile = buildChatProfile(provider, {
      enabled: true,
      routeKey: 'kimi-coding',
      apiKeyRef: 'KIMI_API_KEY',
      customProvider: { name: 'kimi-coding', sdkType: 'openai', importedFromDsh: true },
      customModels: {
        'k3.2-flash': {
          id: 'k3.2-flash',
          providerId: 'imported-kimi-coding',
          type: 'chat',
          displayName: 'Kimi K3.2 Flash',
          enabled: true,
        },
      },
    }, 'https://api.kimi.com/coding/v1')
    expect(profile?.baseURL).toBe('https://api.kimi.com/coding/v1')
    expect(profile?.api).toBe('openai-completions')
    expect(profile?.models?.map(model => model.id)).toEqual(['k3.2-flash'])
  })

  it('maps an explicit reasoning ability to the default thinking levels', () => {
    const mapped = mapChatModelToPiAiProfile({
      id: 'k3.2-flash',
      providerId: 'imported-kimi-coding',
      type: 'chat',
      displayName: 'Kimi K3.2 Flash',
      abilities: { reasoning: true },
    })
    expect(mapped.reasoningEfforts).toEqual({ off: null, low: 'low', medium: 'medium', high: 'high' })
  })

  it('preserves configured thinking levels and rejects incomplete configurations', () => {
    expect(reasoningEffortsForModel({
      id: 'k3.2-flash',
      providerId: 'imported-kimi-coding',
      type: 'chat',
      displayName: 'Kimi K3.2 Flash',
      reasoningEfforts: { off: null, low: 'low', high: 'high', unknown: 'ignored' },
    })).toEqual({ off: null, low: 'low', high: 'high' })
    expect(reasoningEffortsForModel({
      id: 'k3.2-flash',
      providerId: 'imported-kimi-coding',
      type: 'chat',
      displayName: 'Kimi K3.2 Flash',
      reasoningEfforts: { off: null },
      abilities: { reasoning: true },
    })).toEqual({ off: null, low: 'low', medium: 'medium', high: 'high' })
    expect(reasoningEffortsForModel({
      id: 'plain',
      providerId: 'openai',
      type: 'chat',
      displayName: 'Plain',
      abilities: { reasoning: false },
    })).toBe(false)
  })

  it('projects reasoningEfforts into a refreshed imported model profile', () => {
    const provider = {
      id: 'imported-kimi-coding',
      name: 'kimi-coding',
      description: '',
      settings: { sdkType: 'openai', supportResponsesApi: true },
    }
    const profile = buildChatProfile(provider, {
      enabled: true,
      routeKey: 'kimi-coding',
      customProvider: { name: 'kimi-coding', sdkType: 'openai', importedFromDsh: true },
      customModels: {
        'k3.2-flash': {
          id: 'k3.2-flash',
          providerId: 'imported-kimi-coding',
          type: 'chat',
          displayName: 'Kimi K3.2 Flash',
          enabled: true,
          reasoningEfforts: { off: null, low: 'low', high: 'high' },
        },
      },
    }, 'https://api.kimi.com/coding/v1')
    expect(profile?.models?.[0]?.reasoningEfforts).toEqual({ off: null, low: 'low', high: 'high' })
  })

  it('prefers an explicit imported provider base URL over the route default', () => {
    const provider = {
      id: 'imported-custom',
      name: 'custom',
      description: '',
      settings: { sdkType: 'openai' },
    }
    const profile = buildChatProfile(provider, {
      enabled: true,
      routeKey: 'custom-route',
      config: { baseURL: 'https://gateway.example/v1' },
      customProvider: { name: 'custom', sdkType: 'openai', importedFromDsh: true },
      customModels: {
        'model-1': {
          id: 'model-1',
          providerId: 'imported-custom',
          type: 'chat',
          displayName: 'Model 1',
          enabled: true,
        },
      },
    }, 'https://api.example/default/v1')
    expect(profile?.baseURL).toBe('https://gateway.example/v1')
  })

  it('routes DeepSeek onto DSH official deepseek-official provider instead of a custom lobe profile', () => {
    const provider = providerOf('deepseek')!
    expect(providerRouteKey('deepseek', undefined)).toBe('deepseek-official')
    expect(providerRouteKey('deepseek', { routeKey: 'lobe-deepseek', enabled: true })).toBe('deepseek-official')
    expect(buildChatProfile(provider, { enabled: true, apiKeyRef: 'DEEPSEEK_API_KEY' })).toBeUndefined()
  })

  it('gives the plugin Anthropic route an explicit endpoint and independent credential', () => {
    const profile = buildChatProfile(providerOf('anthropic')!, { enabled: true })
    expect(profile?.apiKeyEnv).toBe('LOBE_ANTHROPIC_API_KEY')
    expect(profile?.baseURL).toBe('https://api.anthropic.com')
    expect(profile?.models?.length).toBeGreaterThan(0)
  })
})
