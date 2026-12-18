import type { ClientStateView } from '../../service/providers.types'
import { defineEventHandler } from 'h3'
import { providers } from '../../service/providers'

export interface StatePayload extends ClientStateView {}

export const getState = defineEventHandler(async (): Promise<unknown> => providers.clientState())
