import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {} from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-settings'
import { server } from './server/index'
import { resolveUnifiedProviderStatePath } from './service/paths'
import { UnifiedProviderService } from './service/unified-provider'

export const name = 'dsh-unified-provider'
export const inject = ['webServer', 'connection', 'connection.authentication', 'llm', 'settings', 'credentials'] as const

export function apply(ctx: Context): void {
  const service = new UnifiedProviderService(ctx, resolveUnifiedProviderStatePath())
  ctx.effect(() => {
    const started = service.start()
    started.catch((error: unknown) => {
      ctx.logger.warn?.(`[dsh-unified-provider] 初始化失败：${error instanceof Error ? error.message : String(error)}`)
    })
    return async () => {
      await started.catch(() => undefined)
      await service.dispose()
    }
  }, 'dsh-unified-provider:service')
  ctx.effect(() => server(ctx, { service }), 'dsh-unified-provider:routes')
}
