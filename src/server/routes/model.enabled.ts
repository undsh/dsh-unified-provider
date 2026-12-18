import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler, readBody } from 'h3'
import { requireBoolean, requireRecord, requireString } from '../validation'

export const setModelEnabled = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, modelId: string, enabled: boolean }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const modelId = requireString(body.modelId, 'modelId')
  const enabled = requireBoolean(body.enabled, 'enabled')
  const { service } = getServerOptions<ServerOptions>(event)
  return service.setModelEnabled(providerId, modelId, enabled)
})
