import type { Context } from '@deepseek-ai/cordis'
import { NEARTOKEN_PLUGIN_PACKAGE } from '../lib/neartoken'

type RemoteResult<T>
  = | { readonly ok: true, readonly value: T }
    | { readonly ok: false, readonly error: { readonly code?: string, readonly message?: string } }

interface BundleInfo {
  readonly name: string
  readonly enabled: boolean
  readonly installed: boolean
  readonly version?: string
  readonly installTarget?: { readonly spec: string, readonly version: string }
}

interface ChangeResult {
  readonly application: 'applied' | 'restart-required' | 'overridden' | 'failed' | 'cancelled'
  readonly error?: { readonly code?: string, readonly message?: string }
}

interface PluginManagerRemote {
  listBundles: (options?: { readonly names?: readonly string[] }) => Promise<RemoteResult<readonly BundleInfo[]>>
  installBundle: (spec: string, options?: { enabled?: boolean, expected?: { readonly name: string, readonly version: string } }) => Promise<RemoteResult<ChangeResult>>
  setBundleEnabled: (name: string, enabled: boolean) => Promise<RemoteResult<ChangeResult>>
}

export type NearTokenInstallOutcome
  = | { readonly kind: 'ready' }
    | { readonly kind: 'reload-required' }
    | { readonly kind: 'restart-required' }
    | { readonly kind: 'failed', readonly message: string }

function pluginManagerOf(ctx: Context): PluginManagerRemote | undefined {
  try {
    const read = ctx.get as unknown as (key: string) => unknown
    return read.call(ctx, 'remote.pluginManager') as PluginManagerRemote | undefined
  }
  catch {
    return undefined
  }
}

function failureOf(error: { readonly code?: string, readonly message?: string } | undefined, fallback: string): string {
  return error?.message ?? error?.code ?? fallback
}

export async function ensureNearTokenPlugin(ctx: Context): Promise<NearTokenInstallOutcome> {
  const manager = pluginManagerOf(ctx)
  if (manager === undefined)
    return { kind: 'failed', message: 'plugin-manager-unavailable' }
  let bundles: readonly BundleInfo[]
  try {
    const listed = await manager.listBundles({})
    if (!listed.ok)
      return { kind: 'failed', message: failureOf(listed.error, 'list-failed') }
    bundles = listed.value
  }
  catch (error) {
    return { kind: 'failed', message: error instanceof Error ? error.message : String(error) }
  }
  const bundle = bundles.find(item => item.name === NEARTOKEN_PLUGIN_PACKAGE)
  try {
    if (bundle?.installed === true && bundle.enabled)
      return { kind: 'ready' }
    if (bundle?.installed === true) {
      const result = await manager.setBundleEnabled(NEARTOKEN_PLUGIN_PACKAGE, true)
      if (!result.ok)
        return { kind: 'failed', message: failureOf(result.error, 'enable-failed') }
      if (result.value.application === 'restart-required')
        return { kind: 'restart-required' }
      if (result.value.application === 'failed' || result.value.application === 'cancelled')
        return { kind: 'failed', message: failureOf(result.value.error, result.value.application) }
      return { kind: 'reload-required' }
    }
    const target = bundle?.installTarget
    const specs = [...new Set([
      ...(target === undefined ? [] : [target.spec, `${NEARTOKEN_PLUGIN_PACKAGE}@${target.version}`]),
      NEARTOKEN_PLUGIN_PACKAGE,
    ])]
    let lastError = 'install-failed'
    for (const spec of specs) {
      const result = await manager.installBundle(spec, { enabled: true })
      if (!result.ok) {
        lastError = failureOf(result.error, 'install-failed')
        continue
      }
      if (result.value.application === 'restart-required')
        return { kind: 'restart-required' }
      if (result.value.application === 'failed' || result.value.application === 'cancelled') {
        lastError = failureOf(result.value.error, result.value.application)
        continue
      }
      return { kind: 'reload-required' }
    }
    return { kind: 'failed', message: lastError }
  }
  catch (error) {
    return { kind: 'failed', message: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Turn the separate NearToken bundle off or on through the same DSH Plugin
 * Manager remote. Enabling reuses ensureNearTokenPlugin (install or enable);
 * disabling calls setBundleEnabled so the switch is not just local UI state.
 * @param ctx - client context that may expose remote.pluginManager.
 * @param enabled - requested state for the NearToken bundle.
 * @returns the same outcome vocabulary as install, for status/toast display.
 */
export async function setNearTokenPluginEnabled(ctx: Context, enabled: boolean): Promise<NearTokenInstallOutcome> {
  if (enabled)
    return ensureNearTokenPlugin(ctx)
  const manager = pluginManagerOf(ctx)
  if (manager === undefined)
    return { kind: 'failed', message: 'plugin-manager-unavailable' }
  try {
    const result = await manager.setBundleEnabled(NEARTOKEN_PLUGIN_PACKAGE, false)
    if (!result.ok)
      return { kind: 'failed', message: failureOf(result.error, 'disable-failed') }
    if (result.value.application === 'restart-required')
      return { kind: 'restart-required' }
    if (result.value.application === 'failed' || result.value.application === 'cancelled')
      return { kind: 'failed', message: failureOf(result.value.error, result.value.application) }
    return { kind: 'reload-required' }
  }
  catch (error) {
    return { kind: 'failed', message: error instanceof Error ? error.message : String(error) }
  }
}
