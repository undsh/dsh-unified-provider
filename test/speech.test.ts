import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { SpeechTranscriptionError } from '@deepseek-ai/dsh-experimental-speech-to-text'
import { describe, expect, it } from 'vitest'
import { transcribeOpenAiSpeech } from '../src/service/speech'

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const optionalSpeechPackage = '@deepseek-ai/dsh-experimental-speech-to-text'

function pnpm(args: string[]): { command: string, args: string[], shell?: boolean } {
  const execPath = process.env.npm_execpath
  if (execPath === undefined)
    return { command: 'pnpm', args, shell: process.platform === 'win32' }
  return /\.(?:c?js|mjs)$/u.test(execPath) ? { command: process.execPath, args: [execPath, ...args] } : { command: execPath, args }
}

function run(invocation: ReturnType<typeof pnpm>, cwd: string) {
  const result = spawnSync(invocation.command, invocation.args, {
    cwd,
    encoding: 'utf8',
    env: process.env,
    shell: invocation.shell,
    timeout: 120_000,
  })
  if (result.error !== undefined)
    throw result.error
  return { status: result.status, output: `${result.stdout ?? ''}\n${result.stderr ?? ''}` }
}

describe('optional speech dependency', () => {
  it('loads the packed provider when the experimental speech package is absent', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-unified-speech-missing-'))
    try {
      const packDir = join(root, 'pack')
      const appDir = join(root, 'app')
      await Promise.all([mkdir(packDir, { recursive: true }), mkdir(appDir, { recursive: true })])
      await writeFile(join(appDir, 'package.json'), JSON.stringify({ name: 'speech-dependency-probe', private: true, type: 'module' }))
      const manifest = JSON.parse(await readFile(join(repoRoot, 'package.json'), 'utf8')) as { version: string }
      const packed = run(pnpm(['pack', '--ignore-scripts', '--pack-destination', packDir]), repoRoot)
      expect(packed.status, packed.output).toBe(0)
      const tarball = join(packDir, `dsh-unified-provider-${manifest.version}.tgz`)
      expect(existsSync(tarball)).toBe(true)
      const installed = run(pnpm(['add', '--ignore-scripts', '--no-frozen-lockfile', tarball]), appDir)
      expect(installed.status, installed.output).toBe(0)
      expect(existsSync(join(appDir, 'node_modules', optionalSpeechPackage))).toBe(false)
      const installedManifest = JSON.parse(await readFile(join(appDir, 'node_modules', 'dsh-unified-provider', 'package.json'), 'utf8')) as { version: string, dependencies?: Record<string, string>, peerDependencies?: Record<string, string>, peerDependenciesMeta?: Record<string, { optional?: boolean }> }
      expect(installedManifest.version).toBe(manifest.version)
      expect(installedManifest.dependencies?.[optionalSpeechPackage]).toBeUndefined()
      expect(installedManifest.peerDependencies?.[optionalSpeechPackage]).toBe('^0.3.0-rc.1')
      expect(installedManifest.peerDependenciesMeta?.[optionalSpeechPackage]?.optional).toBe(true)
      const imported = run({ command: process.execPath, args: ['--input-type=module', '--eval', 'const plugin = await import(\'dsh-unified-provider\'); console.log(JSON.stringify({ name: plugin.name, apply: typeof plugin.apply, routes: Array.isArray(plugin.inject) }));'], shell: false }, appDir)
      expect(imported.status, imported.output).toBe(0)
      expect(JSON.parse(imported.output.trim())).toEqual({ name: 'dsh-unified-provider', apply: 'function', routes: true })
    }
    finally {
      await rm(root, { recursive: true, force: true, maxRetries: 3 })
    }
  }, 180_000)

  it('keeps official SpeechTranscriptionError classification when the speech package is present', async () => {
    const failure = await transcribeOpenAiSpeech(
      { baseURL: 'http://127.0.0.1:9/v1', modelId: 'whisper-1' },
      { audio: new Uint8Array(12), language: 'auto' },
      new AbortController().signal,
    ).then(() => undefined, (error: unknown) => error)
    expect(failure).toBeInstanceOf(SpeechTranscriptionError)
    expect(failure).toMatchObject({
      name: 'SpeechTranscriptionError',
      code: 'invalid-audio',
      message: 'The speech input is not a WAV recording',
    })
  })
})
