import type { OAuthStatusView } from '../../service/providers.types'
import { defineEventHandler, HTTPError, readBody } from 'h3'
import { providers } from '../../service/providers'
import { requireRecord, requireString } from '../validation'

export const oauthAction = defineEventHandler(async (event): Promise<unknown> => {
  const body = requireRecord(await readBody<{ providerId: string, action: string, value?: string }>(event), 'body')
  const providerId = requireString(body.providerId, 'providerId')
  const action = requireString(body.action, 'action')
  try {
    let result: OAuthStatusView
    switch (action) {
      case 'status':
        result = await providers.oauthStatus(providerId)
        break
      case 'start':
        result = await providers.oauthStart(providerId)
        break
      case 'answer':
        result = await providers.oauthAnswer(providerId, requireString(body.value, 'value'))
        break
      case 'cancel':
        result = await providers.oauthCancel(providerId)
        break
      case 'sign-out':
        result = await providers.oauthSignOut(providerId)
        break
      default:
        throw new Error('未知的 OAuth 操作')
    }
    return result
  }
  catch (error) {
    throw new HTTPError({ status: 400, message: error instanceof Error ? error.message : String(error) })
  }
})
