import type { ClientStateView } from '../../service/unified-provider'
import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler } from 'h3'

export interface StatePayload extends ClientStateView {}

export const getState = defineEventHandler(async (event): Promise<StatePayload> => {
  const { service } = getServerOptions<ServerOptions>(event)
  return service.clientState()
})
