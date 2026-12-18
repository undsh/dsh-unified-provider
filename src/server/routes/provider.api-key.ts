import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler, HTTPError, readBody } from 'h3'
import { requireRecord, requireString } from '../validation'

export const setProviderApiKey = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, value: string | null }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  if (body.value !== null && typeof body.value !== 'string')
    throw new HTTPError({ status: 400, message: 'value 必须是字符串或 null' })
  const { service } = getServerOptions<ServerOptions>(event)
  return service.setProviderApiKey(providerId, body.value as string | null)
})
