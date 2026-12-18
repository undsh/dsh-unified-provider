import type { CatalogModel } from '../../types/provider'
import { defineEventHandler, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireBoolean, requireRecord, requireString } from '../validation'

export const saveModel = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, modelId: string, create: boolean, patch: Record<string, unknown> }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const modelId = requireString(body.modelId, 'modelId')
  const create = requireBoolean(body.create, 'create')
  const patch = requireRecord(body.patch, 'patch') as Partial<CatalogModel>
  return providers.saveModel(providerId, modelId, patch, create)
})
