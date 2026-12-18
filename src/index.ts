import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {} from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-settings'
import { server } from './server/index'
import { providers } from './service/providers'

export const name = 'dsh-unified-provider'
export const inject = ['webServer', 'connection', 'connection.authentication', 'llm', 'settings', 'credentials'] as const

export async function apply(ctx: Context): Promise<void> {
  await ctx.effect(() => server(ctx), 'dsh-unified-provider:routes')
  await ctx.effect(async () => {
    const dispose = await providers.start()
    return dispose
  }, 'dsh-unified-provider:service')
}
