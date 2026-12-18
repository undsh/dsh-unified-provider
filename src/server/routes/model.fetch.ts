import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler, HTTPError, readBody } from 'h3'
import { requireRecord, requireString } from '../validation'

export const fetchModels = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const { service } = getServerOptions<ServerOptions>(event)
  try {
    return await service.fetchProviderModels(providerId)
  }
  catch (error) {
    throw new HTTPError({ status: 400, message: error instanceof Error ? error.message : String(error) })
  }
})
