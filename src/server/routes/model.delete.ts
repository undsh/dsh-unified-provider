import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler, readBody } from 'h3'
import { requireRecord, requireString } from '../validation'

export const deleteModel = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, modelId: string }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const modelId = requireString(body.modelId, 'modelId')
  const { service } = getServerOptions<ServerOptions>(event)
  return service.deleteModel(providerId, modelId)
})
