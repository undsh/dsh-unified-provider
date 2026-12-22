import type { ChildProcess } from 'node:child_process'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { dshCli, dshEnv } from './dsh-cli'

const root = resolve(import.meta.dirname, '..')
const profile = process.env.DSH_DEV_PROFILE || 'dev'
const port = process.env.DSH_DEV_PORT || '3091'
const node = process.env.DSH_DEV_NODE || process.execPath
const cli = dshCli(process.env.DSH_DEV_CLI)
const tsdown = join(root, 'node_modules/tsdown/dist/run.mjs')
const persistent = process.env.DSH_DEV_HOME?.trim()
const home = persistent ? resolve(persistent) : mkdtempSync(join(tmpdir(), 'dsh-unified-dev-'))
const env = dshEnv(home)
const children = new Map<ChildProcess, Promise<void>>()
let stopping = false

function run(args: string[], cwd = home, quiet = false): Promise<void> {
  if (stopping)
    throw new Error('Development instance stopped')
  const child = spawn(node, args, { cwd, env, stdio: ['inherit', quiet ? 'ignore' : 'inherit', 'inherit'], windowsHide: true })
  const done = new Promise<void>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code) => {
      children.delete(child)
      if (code === 0 || stopping)
        resolve()
      else
        reject(new Error(`${args[0]} exited ${code}`))
    })
  })
  children.set(child, done)
  return done
}

async function prepareProfile(): Promise<void> {
  mkdirSync(home, { recursive: true })
  const manifest = join(home, 'profiles', profile, 'package.json')
  if (!existsSync(manifest))
    await run([cli, profile, '--from-default-profile', 'web', '--dump-config'], home, true)
  const { dependencies } = JSON.parse(readFileSync(manifest, 'utf8'))
  const link = `link:${root.replaceAll('\\', '/')}`
  const plugins = []
  if (dependencies?.['dsh-unified-provider'] !== link)
    plugins.push(link)
  if (!dependencies?.['dsh-taiwind'])
    plugins.push('dsh-taiwind@^0.4.2')
  if (plugins.length)
    await run([cli, 'plugin', '--profile', profile, 'add', '--ignore-scripts', ...plugins])
}

function stop(): void {
  stopping = true
  for (const child of children.keys())
    child.kill()
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)

try {
  console.log(`[dev:dsh] DSH_HOME=${home}`)
  await prepareProfile()
  const build = !process.argv.includes('--no-build')
  if (build)
    await run([tsdown], root)
  const args = [cli, '--profile', profile, '--port', port]
  if (process.argv.includes('--no-open'))
    args.push('--no-open')
  const tasks = [run(args)]
  if (build && !process.argv.includes('--once'))
    tasks.push(run([tsdown, '--watch'], root))
  await Promise.race(tasks)
}
finally {
  stop()
  await Promise.allSettled(children.values())
  if (!persistent)
    await rm(home, { recursive: true, force: true, maxRetries: 3 })
}
