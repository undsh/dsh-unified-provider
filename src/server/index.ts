/// <reference types="node" />
import type { ConnectionTrustRequest } from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type { H3Event } from 'h3'
import { defineWebServer } from 'dsh-h3'
import { getServerContext } from 'dsh-h3/utils'
import { HTTPError } from 'h3'
import { getCatalog } from './routes/catalog.get'
import { deleteModel } from './routes/model.delete'
import { setModelEnabled } from './routes/model.enabled'
import { fetchModels } from './routes/model.fetch'
import { saveModel } from './routes/model.save'
import { setProviderApiKey } from './routes/provider.api-key'
import { checkProvider } from './routes/provider.check'
import { updateProviderConfig } from './routes/provider.config'
import { createCustomProvider } from './routes/provider.create'
import { setProviderEnabled } from './routes/provider.enabled'
import { oauthAction } from './routes/provider.oauth'
import { getState } from './routes/state.get'

function trustRequest(event: H3Event): ConnectionTrustRequest {
  return {
    headers: event.req.headers,
    method: event.req.method,
    url: event.req.url,
    ...(event.req.signal === undefined ? {} : { signal: event.req.signal }),
  }
}

export const server = defineWebServer((app) => {
  app.use((event) => {
    const ctx = getServerContext(event)
    const admission = ctx.connection.admit(trustRequest(event))
    if ('rejection' in admission) {
      throw new HTTPError({
        status: admission.rejection,
        message: admission.rejection === 401 ? '请先登录 DSH' : '无法验证连接来源',
      })
    }
  })

  // The browser-generated client expects one stable prefix for every route.
  app.get('/api/unified-provider/catalog', getCatalog)
  app.get('/api/unified-provider/state', getState)
  app.post('/api/unified-provider/providers/enabled', setProviderEnabled)
  app.post('/api/unified-provider/providers/config', updateProviderConfig)
  app.post('/api/unified-provider/providers/api-key', setProviderApiKey)
  app.post('/api/unified-provider/models/enabled', setModelEnabled)
  app.post('/api/unified-provider/models/save', saveModel)
  app.post('/api/unified-provider/models/delete', deleteModel)
  app.post('/api/unified-provider/providers/check', checkProvider)
  app.post('/api/unified-provider/models/fetch', fetchModels)
  app.post('/api/unified-provider/providers/create', createCustomProvider)
  app.post('/api/unified-provider/providers/oauth', oauthAction)
})
