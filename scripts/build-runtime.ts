import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const lobehubRoot = resolve(process.env.LOBEHUB_SOURCE ?? join(repoRoot, '..', 'lobehub'))
const runtimeRoot = join(lobehubRoot, 'packages/model-runtime/src')
const mapSource = await readFile(join(runtimeRoot, 'runtimeMap.ts'), 'utf8')

const symbols = new Map<string, string>()
for (const match of mapSource.matchAll(/import \{ (\w+) \} from '\.\/providers\/([^']+)'/g))
  symbols.set(match[1]!, match[2]!)
const block = mapSource.slice(mapSource.indexOf('export const providerRuntimeMap = {'))
const mapping: Record<string, string> = {}
for (const match of block.matchAll(/^\s{2}([\w-]+):\s*(\w+),?$/gm)) {
  const folder = symbols.get(match[2]!)
  if (folder !== undefined)
    mapping[match[1]!] = folder
}

const runtime: Record<string, { folder: string, baseURL?: string }> = {}
for (const [id, folder] of Object.entries(mapping)) {
  let source = ''
  try {
    source = await readFile(join(runtimeRoot, 'providers', folder, 'index.ts'), 'utf8')
  }
  catch {
    runtime[id] = { folder }
    continue
  }
  const found = /\bbaseURL:\s*['"`](https?:\/\/[^'"`]+)['"`]/u.exec(source)
  runtime[id] = { folder, ...(found === null ? {} : { baseURL: found[1] }) }
}

// Fill gaps from the installed pi-ai catalog where the product ids coincide.
const piAiRoot = join(repoRoot, 'node_modules/.pnpm/node_modules/@earendil-works/pi-ai')
const piAi = await import(pathToFileURL(join(piAiRoot, 'dist/providers/all.js')).href) as {
  builtinProviders: () => Array<{ id: string, baseUrl?: string }>
}
const piBase = new Map(piAi.builtinProviders().map(provider => [provider.id, provider.baseUrl]))
for (const [id, entry] of Object.entries(runtime)) {
  if (entry.baseURL === undefined) {
    const fallback = piBase.get(id) ?? piBase.get(id.replaceAll('-', '')) ?? piBase.get(id === 'moonshot' ? 'moonshotai' : id === 'zhipu' ? 'zai' : '')
    if (fallback !== undefined)
      entry.baseURL = fallback
  }
}
const out = join(repoRoot, 'src/catalog/lobehub-runtime.json')
await mkdir(join(repoRoot, 'src/catalog'), { recursive: true })
await writeFile(out, JSON.stringify(runtime))
console.log(JSON.stringify({ mapped: Object.keys(runtime).length, withBaseURL: Object.values(runtime).filter(entry => entry.baseURL !== undefined).length }))
