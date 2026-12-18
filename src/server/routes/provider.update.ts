import type { UpdateCustomProviderInput } from '../../service/providers.types'
import { defineEventHandler, HTTPError, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireRecord, requireString } from '../validation'

export const updateCustomProvider = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{
    providerId: string
    name?: string
    description?: string | null
    logo?: string | null
    sdkType?: string
  }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  if (body.description !== undefined && body.description !== null && typeof body.description !== 'string')
    throw new HTTPError({ status: 400, message: 'description 必须是字符串或 null' })
  if (body.logo !== undefined && body.logo !== null && typeof body.logo !== 'string')
    throw new HTTPError({ status: 400, message: 'logo 必须是字符串或 null' })
  const input: UpdateCustomProviderInput = {
    ...(body.name === undefined ? {} : { name: requireString(body.name, 'name') }),
    ...(body.description === undefined ? {} : { description: body.description }),
    ...(body.logo === undefined ? {} : { logo: body.logo }),
    ...(body.sdkType === undefined ? {} : { sdkType: requireString(body.sdkType, 'sdkType') }),
  }
  try {
    return await providers.updateCustomProvider(providerId, input)
  }
  catch (error) {
    throw new HTTPError({ status: 400, message: error instanceof Error ? error.message : String(error) })
  }
})
