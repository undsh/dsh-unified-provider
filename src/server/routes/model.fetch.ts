import { defineEventHandler, HTTPError, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireRecord, requireString } from '../validation'

export const fetchModels = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  try {
    return await providers.fetchProviderModels(providerId)
  }
  catch (error) {
    throw new HTTPError({ status: 400, message: error instanceof Error ? error.message : String(error) })
  }
})
