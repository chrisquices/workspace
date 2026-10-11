declare module '@mercuryworkshop/wisp-js/server' {
  export const server: {
    options: Record<string, unknown>
    routeRequest(
      request: import('node:http').IncomingMessage,
      socket: import('node:stream').Duplex,
      head: Buffer,
    ): void
  }
  export const logging: { ERROR: number; set_level(level: number): void }
}
