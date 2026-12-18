import type { ModelOverride, ProviderState, UnifiedProviderState } from '../types/provider'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import process from 'node:process'
import { oauthRouteKeyFor } from '../lib/oauth-providers'

export function emptyState(now = new Date().toISOString()): UnifiedProviderState {
  return {
    version: 1,
    providers: {},
    importedProfiles: {},
    createdAt: now,
    updatedAt: now,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validateState(value: unknown): asserts value is UnifiedProviderState {
  if (!isRecord(value) || value.version !== 1)
    throw new Error('Unified provider state has an unsupported version')
  if (!isRecord(value.providers))
    throw new Error('Unified provider state has no providers map')
  if (!isRecord(value.importedProfiles))
    throw new Error('Unified provider state has no importedProfiles map')
  if (typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string')
    throw new Error('Unified provider state has no timestamps')
  for (const [id, provider] of Object.entries(value.providers)) {
    if (!isRecord(provider))
      throw new Error(`Unified provider state for ${id} is not an object`)
    if (provider.modelOverrides !== undefined && !isRecord(provider.modelOverrides))
      throw new Error(`Unified provider state for ${id} has an invalid modelOverrides map`)
    if (provider.customModels !== undefined && !isRecord(provider.customModels))
      throw new Error(`Unified provider state for ${id} has an invalid customModels map`)
  }
}

export class UnifiedStateStore {
  private state: UnifiedProviderState | null = null
  private queue: Promise<void> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  async load(): Promise<UnifiedProviderState> {
    if (this.state !== null)
      return this.state
    try {
      const raw = await readFile(this.filePath, 'utf8')
      const parsed: unknown = JSON.parse(raw)
      validateState(parsed)
      this.state = parsed
    }
    catch (error) {
      const code = isRecord(error) ? error.code : undefined
      if (code === 'ENOENT') {
        this.state = emptyState()
      }
      else {
        throw new Error(`无法读取统一服务商状态：${error instanceof Error ? error.message : String(error)}`)
      }
    }
    return this.state
  }

  get current(): UnifiedProviderState {
    if (this.state === null)
      throw new Error('Unified provider state is not loaded')
    return this.state
  }

  async transact<T>(mutate: (draft: UnifiedProviderState) => T): Promise<T> {
    const previous = this.queue
    let resolveQueue: () => void = () => {}
    this.queue = new Promise<void>((resolve) => {
      resolveQueue = resolve
    })
    await previous
    try {
      const state = await this.load()
      const draft = structuredClone(state) as UnifiedProviderState
      const result = mutate(draft)
      draft.updatedAt = new Date().toISOString()
      await this.write(draft)
      this.state = draft
      return result
    }
    finally {
      resolveQueue()
    }
  }

  private async write(state: UnifiedProviderState): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true })
    const temporary = `${this.filePath}.${process.pid}.${Date.now()}.tmp`
    await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    try {
      await rename(temporary, this.filePath)
    }
    catch (error) {
      await rm(temporary, { force: true })
      throw error
    }
  }
}

export function defaultApiKeyRef(routeKey: string): string {
  return `${routeKey.toUpperCase().replace(/[^A-Z0-9]+/gu, '_').replace(/^_+|_+$/gu, '')}_API_KEY`
}

export function providerRouteKey(providerId: string, provider: ProviderState | undefined): string {
  if (providerId === 'deepseek' && (provider?.routeKey === undefined || provider.routeKey === 'lobe-deepseek'))
    return 'deepseek-official'
  return provider?.routeKey ?? oauthRouteKeyFor(providerId) ?? `lobe-${providerId}`
}

export function providerEnabled(provider: { enabled?: boolean } | undefined, catalogDefault: boolean, custom: boolean): boolean {
  if (provider?.enabled !== undefined)
    return provider.enabled
  return custom ? false : catalogDefault
}

export function modelEnabled(providerId: string, modelId: string, defaultEnabled: boolean, provider: ProviderState | undefined): boolean {
  const override = provider?.modelOverrides?.[modelId]
  return override?.enabled ?? defaultEnabled
}

export function modelOverrideOf(provider: ProviderState | undefined, modelId: string): ModelOverride {
  return provider?.modelOverrides?.[modelId] ?? {}
}
