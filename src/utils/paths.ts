import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'

function dshHome(): string {
  const raw = process.env.DSH_HOME?.trim()
  if (raw === undefined || raw === '')
    return join(homedir(), '.dsh')
  if (raw === '~')
    return homedir()
  if (raw.startsWith('~/') || raw.startsWith('~\\'))
    return join(homedir(), raw.slice(2))
  return resolve(raw)
}

export function resolveUnifiedProviderStatePath(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.DSH_HOME?.trim()
  const base = raw === undefined || raw === ''
    ? join(homedir(), '.dsh')
    : raw === '~'
      ? homedir()
      : raw.startsWith('~/') || raw.startsWith('~\\')
        ? join(homedir(), raw.slice(2))
        : resolve(raw)
  return join(base, 'state', 'unified-provider', 'state.json')
}

export function currentDshHome(): string {
  return dshHome()
}
