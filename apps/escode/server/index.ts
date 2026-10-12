import { createApp } from './app.ts'
import { createAuthentication } from './auth.ts'
import { authConfiguration } from './config.ts'

const config = authConfiguration()
const authentication = await createAuthentication(config)
const app = createApp(authentication, config.production ? 'dist' : undefined)
const server = app.listen(config.port, config.host, () => {
  console.info(`Escode API listening on ${config.host}:${config.port}`)
})
server.once('error', () => {
  authentication.database.close()
  console.error('Escode API could not listen. Check API_HOST and API_PORT.')
  process.exitCode = 1
})
function shutdown() {
  server.close(() => authentication.database.close())
  server.closeIdleConnections()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
