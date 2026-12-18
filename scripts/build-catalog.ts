import { execFileSync } from 'node:child_process'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const lobehubRoot = resolve(process.env.LOBEHUB_SOURCE ?? 'G:/Projects/lobehub')
const scratch = join(repoRoot, 'temp/lobe-model-bank')
const outDir = join(repoRoot, 'src/catalog')

interface ProviderLike {
  id: string
  chatModels?: unknown
  [key: string]: unknown
}
interface ModelLike {
  id: string
  providerId: string
  type: string
  [key: string]: unknown
}

function providerDescriptions(locale: string): Record<string, string> {
  const raw = JSON.parse(execFileSync('node', ['-e', `process.stdout.write(require('node:fs').readFileSync(${JSON.stringify(join(lobehubRoot, 'locales', locale, 'providers.json'))}, 'utf8'))`], { encoding: 'utf8' })) as Record<string, string>
  return Object.fromEntries(Object.entries(raw).filter(([key]) => key.endsWith('.description')).map(([key, value]) => [key.slice(0, -'.description'.length), value]))
}

async function main(): Promise<void> {
  const commit = execFileSync('git', ['-C', lobehubRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  await rm(scratch, { recursive: true, force: true })
  await mkdir(scratch, { recursive: true })
  await cp(join(lobehubRoot, 'packages/model-bank/src'), join(scratch, 'src'), { recursive: true })
  const shimDir = join(scratch, 'node_modules/@lobechat/business-const')
  await mkdir(shimDir, { recursive: true })
  await writeFile(join(shimDir, 'index.js'), [
    'export const ENABLE_BUSINESS_FEATURES = true',
    'export const BRANDING_NAME = "LobeHub"',
    '',
  ].join('\n'))
  await writeFile(join(shimDir, 'package.json'), JSON.stringify({ name: '@lobechat/business-const', type: 'module', exports: { '.': './index.js' } }))

  const providersModule = await import(pathToFileURL(join(scratch, 'src/modelProviders/index.ts')).href) as {
    getDefaultModelProviderList: () => ProviderLike[]
  }
  const modelsModule = await import(pathToFileURL(join(scratch, 'src/aiModels/index.ts')).href) as {
    LOBE_DEFAULT_MODEL_LIST: ModelLike[]
  }

  const allProviders = providersModule.getDefaultModelProviderList()
  const providers = allProviders
    .filter(provider => provider.id !== 'lobehub')
    .map((provider) => {
      const { chatModels: _chatModels, ...card } = provider
      return card
    })
  const ids = new Set(providers.map(provider => provider.id))
  const models = modelsModule.LOBE_DEFAULT_MODEL_LIST.filter(model => ids.has(model.providerId))

  const locales = {
    zh: JSON.parse(await readFile(join(lobehubRoot, 'locales/zh-CN/modelProvider.json'), 'utf8')) as Record<string, string>,
    en: JSON.parse(await readFile(join(lobehubRoot, 'locales/en-US/modelProvider.json'), 'utf8')) as Record<string, string>,
  }
  const descriptions = {
    zh: providerDescriptions('zh-CN'),
    en: providerDescriptions('en-US'),
  }

  const counts = new Map<string, number>()
  for (const model of models) counts.set(model.type, (counts.get(model.type) ?? 0) + 1)

  await mkdir(outDir, { recursive: true })
  const snapshot = {
    source: { repo: 'https://github.com/lobehub/lobehub', commit, generatedAt: new Date().toISOString() },
    excluded: ['lobehub'],
    providers,
    models,
    providerDescriptions: descriptions,
  }
  await writeFile(join(outDir, 'lobehub-catalog.json'), JSON.stringify(snapshot))
  await writeFile(join(outDir, 'lobehub-labels.json'), JSON.stringify({ zh: locales.zh, en: locales.en }))
  await writeFile(join(outDir, 'lobehub-catalog-meta.json'), `${JSON.stringify({
    commit,
    providers: providers.length,
    models: models.length,
    types: Object.fromEntries(counts),
  }, null, 2)}\n`)

  console.log(JSON.stringify({ providers: providers.length, models: models.length, types: Object.fromEntries(counts) }))
}

await main()
