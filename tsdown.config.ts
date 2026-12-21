import type { UserConfig } from 'tsdown'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsdown'

export const dshExternal = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  /^@deepseek-ai\//,
  'model-bank',
  /^model-bank\//,
]

const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { name: string }
const id = JSON.stringify(pkg.name)
const srcDirectory = fileURLToPath(new URL('./src', import.meta.url)).replaceAll('\\', '/')

const common: UserConfig = {
  alias: { '@': srcDirectory },
  outDir: 'dist',
  format: 'esm',
  loader: { '.png': 'dataurl' },
  outExtensions: () => ({ js: '.js' }),
  publint: true,
  deps: { neverBundle: dshExternal },
}

export default defineConfig([
  {
    ...common,
    entry: { index: 'src/index.ts' },
    dts: true,
    sourcemap: false,
    clean: true,
  },
  {
    ...common,
    entry: { client: 'src/client/index.tsx' },
    // Client bundles are classic scripts consumed by dsh-client-modules.
    // CJS output is required so its exports remain inside the loader factory.
    format: 'cjs',
    checks: { legacyCjs: false },
    deps: { ...common.deps, onlyBundle: ['@lobehub/icons', 'es-toolkit'] },
    plugins: [{
      name: 'lobehub-client-icons',
      onLog(level, log) {
        if (level === 'warn' && log.code === 'MODULE_LEVEL_DIRECTIVE' && log.message.includes('use client') && /[/\\]@lobehub[/\\]icons[/\\]es[/\\]/.test(log.id ?? log.message))
          return false
      },
    }],
    outExtensions: () => ({ js: '.cjs' }),
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    banner: `window.__ModuleLoader__.load({id:${id},factory:(require)=>{var module={exports:{}};var exports=module.exports;`,
    footer: 'return module.exports;}});',
    dts: false,
    sourcemap: true,
    minify: true,
    clean: false,
  },
])
