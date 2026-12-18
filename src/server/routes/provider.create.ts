import type { CreateCustomProviderInput } from '../../service/providers.types'
import { defineEventHandler, HTTPError, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireRecord, requireString } from '../validation'

export const createCustomProvider = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{
    id: string
    name?: string
    description?: string
    logo?: string
    sdkType: string
    baseURL: string
    apiKey?: string
  }>(event), 'body')
  const input: CreateCustomProviderInput = {
    id: requireString(body.id, 'id'),
    sdkType: requireString(body.sdkType, 'sdkType'),
    baseURL: requireString(body.baseURL, 'baseURL'),
    ...(typeof body.name === 'string' && body.name.trim().length > 0 ? { name: body.name } : {}),
    ...(typeof body.description === 'string' && body.description.trim().length > 0 ? { description: body.description } : {}),
    ...(typeof body.logo === 'string' && body.logo.trim().length > 0 ? { logo: body.logo } : {}),
    ...(typeof body.apiKey === 'string' && body.apiKey.trim().length > 0 ? { apiKey: body.apiKey } : {}),
  }
  try {
    return await providers.createCustomProvider(input)
  }
  catch (error) {
    throw new HTTPError({ status: 400, message: error instanceof Error ? error.message : String(error) })
  }
})
