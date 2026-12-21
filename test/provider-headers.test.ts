import { describe, expect, it } from 'vitest'
import { providerOf } from '../src/catalog/snapshot'
import { buildChatProfile } from '../src/lib/pi-ai-profiles'
import { hasProtectedHeaders, normalizeProviderHeaders, publicProviderHeaders } from '../src/utils/provider-headers'
import { supportsProviderHeaders } from '../src/utils/provider-protocol'

describe('provider headers', () => {
  it('projects only non-sensitive headers into the configured chat route', () => {
    const provider = providerOf('openai')!
    const headers = normalizeProviderHeaders({ 'X-Project': ' team-a ', 'HTTP-Referer': 'https://app.example' })
    expect(headers['X-Project']).toBe('team-a')
    expect(buildChatProfile(provider, { config: { headers } })?.headers).toEqual(headers)
    expect(buildChatProfile(provider, { config: { headers: {} } })?.headers).toBeUndefined()
    expect(supportsProviderHeaders(providerOf('deepseek')!)).toBe(false)
    expect(supportsProviderHeaders(providerOf('chatgpt')!)).toBe(false)
    expect(buildChatProfile(providerOf('chatgpt')!, { config: { headers } })?.headers).toBeUndefined()
  })

  it('rejects ambiguous, malformed or reserved names and credential-like values without echoing inputs', () => {
    for (const input of [
      [],
      { a: 'x', A: 'y' },
      { 'X-Project': '' },
      { foo: 1 },
      { 'X\r\nInjected': 'a' },
      { 'X-Project': 'a\n' },
      { 'X-Project': 'sk-private' },
      { 'X-Project': 'Bearer private' },
      Object.fromEntries(Array.from({ length: 33 }, (_, index) => [`X-Test-${index}`, 'ok'])),
    ]) {
      expect(() => normalizeProviderHeaders(input)).toThrow(/请求头/u)
    }
    for (const name of ['Authorization', 'COOKIE', 'x-api-Key', 'X-Goog-Api-Key', 'Content-Type', 'Host', 'User-Agent', 'Accept', 'Proxy-Authorization', 'Connection', '__proto__', 'X-Forwarded-Host']) {
      expect(() => normalizeProviderHeaders({ [name]: 'private' })).toThrow(/^请求头(?!.*private)/u)
    }
  })

  it('projects existing official headers without copying sensitive entries to state', () => {
    const official = { 'X-Project': 'team', 'Authorization': 'private' }
    expect(hasProtectedHeaders(official)).toBe(true)
    expect(publicProviderHeaders(official)).toEqual({ 'X-Project': 'team' })
    expect(hasProtectedHeaders(publicProviderHeaders(official))).toBe(false)
    expect(official.Authorization).toBe('private')
  })
})
