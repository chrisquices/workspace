import express from 'express'
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node'
import { resolve } from 'node:path'
import type { Authentication } from './auth.ts'

export function createApp({ auth }: Authentication, staticDirectory?: string) {
  const app = express()
  app.disable('x-powered-by')
  app.use((_request, response, next) => {
    response.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
    response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    next()
  })
  app.use('/api', (request, response, next) => {
    response.setHeader('Cache-Control', 'no-store')
    request.headers['x-escode-client-ip'] = request.ip || request.socket.remoteAddress || ''
    next()
  })
  app.all('/api/auth/*path', toNodeHandler(auth))
  app.get('/api/me', async (request, response) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
    if (!session) {
      response.status(401).json({ error: 'Sign in to continue.' })
      return
    }
    response.json({ user: session.user })
  })
  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'Not found.' })
  })
  if (staticDirectory) {
    app.use(express.static(resolve(staticDirectory)))
    app.get('/{*path}', (_request, response) => {
      response.sendFile(resolve(staticDirectory, 'index.html'))
    })
  }
  const errorHandler: express.ErrorRequestHandler = (_error, _request, response, _next) => {
    response.status(500).json({ error: 'The request could not be completed.' })
  }
  app.use(errorHandler)
  return app
}
