import { defineEventHandler, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireBoolean, requireRecord, requireString } from '../validation'

export const setProviderEnabled = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, enabled: boolean }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const enabled = requireBoolean(body.enabled, 'enabled')
  return providers.setProviderEnabled(providerId, enabled)
})
