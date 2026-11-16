// SDK 0.19.1 exposes HTTP only through a window helper. Keep its own request
// forwarding implementation and expose just the transport needed by our worker.
export function extendSdkHttp(source: string): string {
  for (const marker of [
    'const sandboxCores = new WeakMap();',
    'async function forwardHttpRequest(core, port, channel, request)',
  ]) {
    if (!source.includes(marker))
      throw new Error('The Wasmer HTTP adapter needs review for this SDK version.')
  }
  const windowGuard =
    'if (typeof window === "undefined") {\n                throw new WasmerError("WISP networking is only available from the browser entrypoint", "CAPABILITY_UNAVAILABLE");\n            }'
  if (!source.includes(windowGuard))
    throw new Error('The Wasmer worker networking adapter needs review for this SDK version.')
  source = source.replace(
    windowGuard,
    'if (typeof WebSocket === "undefined") throw new Error("Package networking requires WebSocket support.");',
  )
  return `${source}\nexport async function capsuleHttpRequest(sandbox, port, request) {
    const response = await rethrow(sandboxCores.get(sandbox).handleHttpRequest(port, request.method, request.path, request.headers, request.body));
    return { status: response.status, statusText: response.statusText, headers: response.headers, body: Uint8Array.from(response.body) };
  }\n`
}

export function extendSdkNetwork(source: string): string {
  const dependency = '"@mercuryworkshop/wisp-js/client"'
  if (!source.includes(dependency))
    throw new Error('The Wasmer WISP import needs review for this SDK version.')
  return source.replace(dependency, '"./wisp-client.mjs"')
}
