import type { Buffer } from 'node:buffer'
import type { ChildProcess } from 'node:child_process'
import type { Browser, Page } from 'playwright'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { dshCli, dshEnv } from '../../scripts/dsh-cli'

const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const cli = dshCli(process.env.DSH_E2E_DSH)
const chromiumPath = process.env.DSH_E2E_CHROMIUM ?? chromium.executablePath()

let home = ''
let child: ChildProcess | null = null
let browser: Browser | null = null
let page: Page | null = null
let logs = ''

function killTree(): void {
  if (child === null)
    return
  if (process.platform === 'win32') {
    if (child.pid !== undefined)
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  }
  else {
    try {
      process.kill(-child.pid!, 'SIGTERM')
    }
    catch {
      child.kill()
    }
  }
  child = null
}

async function dismissOnboarding(target: Page): Promise<void> {
  for (let index = 0; index < 12; index++) {
    const button = target.getByRole('button', { name: '继续', exact: true })
    if (await button.count() === 0)
      break
    await button.first().click()
    await target.waitForTimeout(500)
  }
  for (const dialog of await target.locator('[role=dialog]').all()) {
    const close = dialog.locator('button[aria-label="关闭"], button[aria-label="Close"]')
    if (await close.count() > 0)
      await close.first().click()
    else
      await target.keyboard.press('Escape')
    await target.waitForTimeout(250)
  }
}

async function openProvidersSettings(target: Page): Promise<void> {
  await dismissOnboarding(target)
  const account = target.getByRole('button', { name: '账号菜单' })
  if (await account.count() > 0) {
    await account.first().click()
    await target.waitForTimeout(300)
    const settings = target.getByRole('menuitem', { name: /设置/ })
    if (await settings.count() > 0) {
      await settings.first().click()
      await target.waitForTimeout(700)
    }
  }
  await target.getByText('服务商', { exact: true }).last().click()
  await target.waitForTimeout(700)
}

async function waitForUrl(): Promise<string> {
  return await new Promise<string>((resolveUrl, reject) => {
    const started = Date.now()
    const timer = setInterval(() => {
      const match = /dsh web: (https?:\/\/\S+)/u.exec(logs)
      if (match !== null) {
        clearInterval(timer)
        resolveUrl(match[1]!)
      }
      else if (child?.exitCode !== null || Date.now() - started > 120_000) {
        clearInterval(timer)
        reject(new Error(`DSH did not print a web URL (exit: ${child?.exitCode}):\n${logs.replace(/https?:\/\/\S+/gu, '[URL]')}`))
      }
    }, 200)
    timer.unref?.()
  })
}

describe('dsh-unified-provider in a real DSH instance', () => {
  beforeAll(async () => {
    if (!existsSync(chromiumPath))
      throw new Error('Missing Chromium. Run pnpm exec playwright install chromium.')
    home = await mkdtemp(join(tmpdir(), 'dsh-unified-e2e-'))
    const env = dshEnv(home)
    const installed = spawnSync(process.execPath, [cli, 'plugin', '--profile', 'web', 'add', '--ignore-scripts', `link:${repoRoot.replaceAll('\\', '/')}`, 'dsh-taiwind@0.4.1', '@deepseek-ai/dsh-experimental-voice-input-bundle@0.3.0-rc.3'], {
      cwd: home,
      encoding: 'utf8',
      env,
      timeout: 240_000,
    })
    if (installed.status !== 0)
      throw new Error(`Failed to install plugin into isolated profile:\n${installed.stdout}\n${installed.stderr}`)

    child = spawn(process.execPath, [cli, 'web', '--no-open', '--port', '0'], {
      cwd: home,
      env,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stdout?.on('data', (chunk: Buffer) => {
      logs += chunk.toString()
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      logs += chunk.toString()
    })
    const url = await waitForUrl()
    browser = await chromium.launch({ executablePath: chromiumPath, headless: true })
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
    page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2500)
  }, 300_000)

  afterAll(async () => {
    await browser?.close().catch(() => undefined)
    killTree()
    if (home !== '')
      await rm(home, { recursive: true, force: true })
  })

  it('lists providers and filters them from the search input', async () => {
    const current = page!
    await openProvidersSettings(current)
    expect(await current.getByRole('heading', { name: '服务商', exact: true }).isVisible()).toBe(true)
    const search = current.getByPlaceholder('搜索服务商…')
    expect(await search.isVisible()).toBe(true)
    await search.fill('DeepSeek')
    expect(await current.locator('article[aria-label="DeepSeek"]').isVisible()).toBe(true)
    expect(await current.locator('article[aria-label="Anthropic"]').count()).toBe(0)
    await search.fill('')
    expect(await current.locator('article[aria-label="Anthropic"]').isVisible()).toBe(true)
    await search.fill('ElevenLabs')
    expect(await current.locator('article[aria-label="ElevenLabs"]').count()).toBe(0)
    await search.fill('')
  })

  it('saves a key, registers an enabled provider, and exposes it on the official 模型 page', async () => {
    const current = page!
    const requests = await current.evaluate(async () => {
      const post = async (path: string, body: object): Promise<number> => {
        const response = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
        return response.status
      }
      const key = await post('/api/unified-provider/providers/api-key', { providerId: 'openai', value: 'sk-e2e-invalid' })
      const enabled = await post('/api/unified-provider/providers/enabled', { providerId: 'openai', enabled: true })
      return { key, enabled }
    })
    expect(requests).toEqual({ key: 200, enabled: 200 })
    const state = await current.evaluate(async () => await (await fetch('/api/unified-provider/state')).json()) as { state: { providers: Record<string, { enabled?: boolean }> } }
    expect(state.state.providers.openai?.enabled).toBe(true)
    await current.waitForTimeout(600)
    const patch = await readFile(join(home, 'profiles', 'web', 'cordis.patch.yml'), 'utf8')
    expect(patch).toContain('lobe-openai')
    await current.reload({ waitUntil: 'domcontentloaded' })
    await current.waitForTimeout(2000)
    await openProvidersSettings(current)
    await current.getByText('模型', { exact: true }).last().click()
    await current.waitForTimeout(700)
    const edits = current.getByRole('button', { name: '编辑' })
    expect(await edits.count()).toBeGreaterThanOrEqual(2)
    await edits.last().click()
    await current.waitForFunction(() => document.body.textContent?.includes('lobe-openai') === true, undefined, { timeout: 8000 })
    expect(await current.getByText('lobe-openai').first().isVisible()).toBe(true)
  })

  it('rejects an unauthenticated state request', async () => {
    const root = await new Promise<string>((resolveRoot) => {
      const match = /dsh web: (https?:\/\/[^/]+)/u.exec(logs)
      resolveRoot(match?.[1] ?? '')
    })
    const response = await fetch(`${root}/api/unified-provider/state`)
    expect(response.status).toBe(401)
  })

  it('opens a model editor but hides unsupported model controls', async () => {
    const current = page!
    await current.reload({ waitUntil: 'domcontentloaded' })
    await current.waitForTimeout(2000)
    await openProvidersSettings(current)
    const card = current.locator('article[aria-label="OpenAI"]')
    expect(await card.count()).toBeGreaterThan(0)
    await card.first().click()
    await current.getByRole('button', { name: '编辑' }).first().click()
    const dialog = current.getByRole('dialog', { name: '模型配置' })
    await dialog.getByText('模型 ID', { exact: true }).waitFor({ timeout: 5000 })
    const modelId = await dialog.getByRole('textbox', { name: '模型 ID' }).inputValue()
    expect(modelId.length).toBeGreaterThan(0)
    const dialogText = await dialog.textContent()
    expect(dialogText).not.toContain('扩展参数')
    expect(dialogText).not.toContain('模型类型')
    expect(dialogText).not.toContain('最大上下文窗口')
    expect(dialogText).not.toContain('最大输出 Token')
    await dialog.getByRole('button', { name: '取消', exact: true }).last().click()
  })

  it('selects the registered OpenAI Whisper model in official voice input', async () => {
    const current = page!
    const statuses = await current.evaluate(async () => {
      const results = []
      for (const [path, body] of [
        ['providers/api-key', { value: 'sk-e2e-invalid' }],
        ['providers/enabled', { enabled: true }],
        ['models/enabled', { modelId: 'whisper-1', enabled: true }],
      ] as const) {
        const response = await fetch(`/api/unified-provider/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ providerId: 'openai', ...body }),
        })
        results.push(response.status)
      }
      return results
    })
    expect(statuses).toEqual([200, 200, 200])
    await current.reload()
    await dismissOnboarding(current)
    await current.getByText('插件', { exact: true }).first().click({ timeout: 10000 })
    await current.getByText('语音输入', { exact: true }).first().click({ timeout: 10000 })
    const id = 'dsh-unified-provider:asr:openai:whisper-1'
    const service = current.locator('select').filter({ has: current.locator(`option[value="${id}"]`) })
    await service.selectOption(id, { timeout: 8000 })
    await expect.poll(() => readFile(join(home, 'profiles', 'web', 'cordis.patch.yml'), 'utf8')).toContain(id)
    await expect.poll(() => service.inputValue()).toBe(id)
  })
})
