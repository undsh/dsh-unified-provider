import type { ProviderConfigPatch } from '../../service/providers.types'
import { defineEventHandler, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireRecord, requireString } from '../validation'

export const updateProviderConfig = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, patch: Record<string, unknown> }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const patch = requireRecord(body.patch, 'patch') as ProviderConfigPatch
  return providers.updateProviderConfig(providerId, patch)
})
