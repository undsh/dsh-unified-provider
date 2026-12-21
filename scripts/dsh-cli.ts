import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

export function dshCli(entry?: string): string {
  const cli = resolve(entry || 'node_modules/.dsh-cli/node_modules/@deepseek-ai/dsh/lib/bin.js')
  if (!existsSync(cli))
    throw new Error(`Missing DSH CLI: ${cli}. Run pnpm run setup:dsh first.`)
  return cli
}

export function dshEnv(home: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, DSH_HOME: home }
  for (const key of ['DSH_PROFILE', 'DSH_PROFILE_DIR', 'DSH_INSTALL_DIR', 'DSH_SESSION_ID', 'DSH_WEB_URL'])
    delete env[key]
  return env
}
