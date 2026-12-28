import { describe, expect, it } from 'vitest'
import { providerOf } from '../src/catalog/snapshot'
import { defaultBaseURL } from '../src/lib/lobehub-adapters'
import { buildChatProfile } from '../src/lib/pi-ai-profiles'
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

  it('routes DeepSeek onto DSH official deepseek-official provider instead of a custom lobe profile', () => {
    const provider = providerOf('deepseek')!
    expect(providerRouteKey('deepseek', undefined)).toBe('deepseek-official')
    expect(providerRouteKey('deepseek', { routeKey: 'lobe-deepseek', enabled: true })).toBe('deepseek-official')
    expect(buildChatProfile(provider, { enabled: true, apiKeyRef: 'DEEPSEEK_API_KEY' })).toBeUndefined()
  })

  it('builds the TokenRiver OpenAI profile with its preset endpoint and model', () => {
    const provider = providerOf('tokenriver')!
    const profile = buildChatProfile(provider, { enabled: true })
    expect(defaultBaseURL('tokenriver')).toBe('https://api.tokenriver.cn/v1')
    expect(profile?.api).toBe('openai-completions')
    expect(profile?.baseURL).toBe('https://api.tokenriver.cn/v1')
    expect(profile?.apiKeyEnv).toBe('LOBE_TOKENRIVER_API_KEY')
    expect(profile?.models?.map(model => model.id)).toEqual(['deepseek-v4.1-flash-1214'])
    expect(profile?.models?.[0]?.contextWindow).toBe(1_000_000)
    expect(profile?.models?.[0]?.maxTokens).toBe(393_216)
    expect(profile?.models?.[0]?.input).toEqual(['text', 'image'])
  })

  it('gives the plugin Anthropic route an explicit endpoint and independent credential', () => {
    const profile = buildChatProfile(providerOf('anthropic')!, { enabled: true })
    expect(profile?.apiKeyEnv).toBe('LOBE_ANTHROPIC_API_KEY')
    expect(profile?.baseURL).toBe('https://api.anthropic.com')
    expect(profile?.models?.length).toBeGreaterThan(0)
  })
})
