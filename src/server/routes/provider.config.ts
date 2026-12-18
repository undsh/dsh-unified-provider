import type { ProviderConfigPatch } from '../../service/unified-provider'
import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler, readBody } from 'h3'
import { requireRecord, requireString } from '../validation'

export const updateProviderConfig = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, patch: Record<string, unknown> }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const patch = requireRecord(body.patch, 'patch') as ProviderConfigPatch
  const { service } = getServerOptions<ServerOptions>(event)
  return service.updateProviderConfig(providerId, patch)
})
