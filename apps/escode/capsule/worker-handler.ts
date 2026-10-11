import { getEnvironment } from './environments'
import { createBrowserClient } from './wasmer'
import { WasmerRuntime, handleRuntimeRequest } from './runtime'
import type { CapsuleRequest, CapsuleResponse } from './types'

export function createRequestHandler(
  createClient = createBrowserClient,
  resolveEnvironment = getEnvironment,
  services?: ConstructorParameters<typeof WasmerRuntime>[2],
) {
  let runtime: WasmerRuntime | undefined
  let environmentId: string | undefined
  return async (request: CapsuleRequest, send: (message: CapsuleResponse) => void) => {
    try {
      if (request.type === 'initialize' || request.type === 'run') {
        if (runtime && environmentId !== request.environmentId)
          throw new Error('Start a new session to change environments.')
        if (!runtime) {
          runtime = new WasmerRuntime(
            resolveEnvironment(request.environmentId),
            createClient,
            services,
          )
          environmentId = request.environmentId
        }
      }
      if (!runtime) {
        if (request.type === 'dispose') send({ id: request.id, type: 'closed' })
        else throw new Error('The environment is not ready. Try again.')
        return
      }
      await handleRuntimeRequest(runtime, request, send)
    } catch (error) {
      send({
        id: request.id,
        type: 'error',
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}
