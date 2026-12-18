import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { defaultApiKeyRef, providerRouteKey, UnifiedStateStore } from '../src/storage/state-store'

const cleanups: Array<() => Promise<void>> = []

afterEach(async () => {
  while (cleanups.length > 0)
    await cleanups.pop()!()
})

async function freshStore() {
  const root = await mkdtemp(join(tmpdir(), 'unified-provider-state-'))
  cleanups.push(() => rm(root, { recursive: true, force: true }))
  const file = join(root, 'nested', 'state.json')
  return { root, file, store: new UnifiedStateStore(file) }
}

describe('unified provider state store', () => {
  it('starts empty, saves atomically, and reloads', async () => {
    const { file, store } = await freshStore()
    expect((await store.load()).providers).toEqual({})
    await store.transact((draft) => {
      draft.providers.openai = { enabled: true, config: { baseURL: 'https://example.test/v1' } }
    })
    expect(JSON.parse(await readFile(file, 'utf8'))).toMatchObject({ version: 1, providers: { openai: { enabled: true } } })
    const reloaded = new UnifiedStateStore(file)
    expect((await reloaded.load()).providers.openai?.config?.baseURL).toBe('https://example.test/v1')
  })

  it('serializes concurrent transactions without losing writes', async () => {
    const { store } = await freshStore()
    await store.load()
    await Promise.all(Array.from({ length: 16 }, (_, index) => store.transact((draft) => {
      draft.importedProfiles[`route-${index}`] = { routeKey: `route-${index}`, providerId: `p${index}`, importedAt: 'now' }
    })))
    expect(Object.keys((await store.load()).importedProfiles)).toHaveLength(16)
  })

  it('refuses to overwrite an unreadable state file', async () => {
    const { file, store } = await freshStore()
    await mkdir(join(file, '..'), { recursive: true })
    await writeFile(file, '{ not valid json', 'utf8')
    await expect(store.load()).rejects.toThrow('无法读取统一服务商状态')
    expect(await readFile(file, 'utf8')).toBe('{ not valid json')
  })

  it('derives stable route and credential names', () => {
    expect(providerRouteKey('openai', undefined)).toBe('lobe-openai')
    expect(providerRouteKey('openai', { routeKey: 'existing-openai' })).toBe('existing-openai')
    expect(defaultApiKeyRef('lobe-openai')).toBe('LOBE_OPENAI_API_KEY')
  })
})
