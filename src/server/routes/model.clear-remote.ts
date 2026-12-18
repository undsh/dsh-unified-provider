import { defineEventHandler, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireRecord, requireString } from '../validation'

export const clearRemoteModels = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  return providers.clearRemoteModels(providerId)
})
