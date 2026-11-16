import { createRequestHandler } from './worker-handler'
import type { CapsuleRequest, CapsuleResponse } from './types'

const handleRequest = createRequestHandler()
function send(message: CapsuleResponse) {
  self.postMessage(message)
}
self.onmessage = ({ data }: MessageEvent<CapsuleRequest>) => {
  void handleRequest(data, send)
}
