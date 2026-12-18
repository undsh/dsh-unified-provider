import type { CatalogModel } from '../../types/provider'
import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler, readBody } from 'h3'
import { requireBoolean, requireRecord, requireString } from '../validation'

export const saveModel = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, modelId: string, create: boolean, patch: Record<string, unknown> }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const modelId = requireString(body.modelId, 'modelId')
  const create = requireBoolean(body.create, 'create')
  const patch = requireRecord(body.patch, 'patch') as Partial<CatalogModel>
  const { service } = getServerOptions<ServerOptions>(event)
  return service.saveModel(providerId, modelId, patch, create)
})
