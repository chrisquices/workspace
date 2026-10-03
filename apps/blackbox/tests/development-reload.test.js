import assert from 'node:assert/strict'
import {test} from 'node:test'
import {once} from 'node:events'
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {buildExtension} from '../scripts/build.js'
import {createReloadServer, developmentHeader} from '../scripts/reload.js'
import {startDevelopmentReload} from '../resources/js/services/development-service.js'

const firstBuild = '11111111-1111-4111-8111-111111111111'
const secondBuild = '22222222-2222-4222-8222-222222222222'
const extensionId = 'a'.repeat(32)
const target = {id: 42, url: 'https://www.instagram.com/p/test/'}

async function fixture(context) {
  const directory = await mkdtemp(join(tmpdir(), 'blackbox-reload-test-'))
  await mkdir(join(directory, 'dist'))
  context.after(() => rm(directory, {recursive: true, force: true}))

  return {directory, stamp: join(directory, 'dist/development.json')}
}

function clientFixture({buildId = firstBuild, status = {}, saved = {}, tab = target, request} = {}) {
  let clock = 100000
  let reloads = 0
  const refreshed = []
  const acknowledged = []
  const alarms = new Map()
  const callbacks = new Set()
  const alarmListeners = new Set()
  const stored = {'blackbox:development-reload': structuredClone(saved)}
  const api = {
    runtime: {id: extensionId, reload() {
      reloads++
    }},
    tabs: {get: async () => tab, reload: async (id) => refreshed.push(id)},
    storage: {local: {
      get: async () => structuredClone(stored),
      set: async (data) => Object.assign(stored, structuredClone(data)),
    }},
    alarms: {
      create: async (name, options) => alarms.set(name, options),
      clear: async (name) => alarms.delete(name),
      onAlarm: {addListener: (listener) => alarmListeners.add(listener), removeListener: (listener) => alarmListeners.delete(listener)},
    },
  }
  const controller = startDevelopmentReload({buildId, server: 'http://127.0.0.1:5188'}, {
    api,
    now: () => clock,
    timers: {setTimeout: (callback) => {
      callbacks.add(callback)

      return callback
    }, clearTimeout: (callback) => callbacks.delete(callback)},
    request: request ?? (async (url, options) => {
      if (url.endsWith('/refreshed')) acknowledged.push(JSON.parse(options.body))

      return {ok: true, json: async () => status}
    }),
  })

  return {controller, refreshed, acknowledged, callbacks, alarms, stored, api, setClock: (value) => clock = value, reloads: () => reloads}
}

test('a development build is announced only after the complete build succeeds', async (context) => {
  const {directory, stamp} = await fixture(context)
  let options
  await buildExtension({directory, development: true, run: async (input) => {
    options = input
    await assert.rejects(readFile(stamp), {code: 'ENOENT'})
  }})
  const published = JSON.parse(await readFile(stamp, 'utf8'))
  assert.equal(JSON.parse(options.define.__BLACKBOX_DEVELOPMENT__).buildId, published.id)
  assert.equal(options.mode, 'development')
  await rm(stamp)
  await assert.rejects(buildExtension({directory, development: true, run: async () => {
    throw new Error('A nested content-script build failed')
  }}), /nested content-script/)
  await assert.rejects(readFile(stamp), {code: 'ENOENT'})
})

test('production builds disable the helper and never publish a development marker', async (context) => {
  const {directory, stamp} = await fixture(context)
  await buildExtension({directory, run: async (options) => {
    assert.equal(options.mode, 'production')
    assert.equal(options.define.__BLACKBOX_DEVELOPMENT__, 'false')
  }})
  await assert.rejects(readFile(stamp), {code: 'ENOENT'})
})

test('the server waits for a completed build and loaded worker before refreshing the selected tab', async (context) => {
  const {directory, stamp} = await fixture(context)
  let clock = 100000
  const server = createReloadServer({directory, now: () => clock, log() {}})
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => {
    server.closeAllConnections()
    server.close()
  })
  const address = `http://127.0.0.1:${server.address().port}`

  async function call(path, body, extraHeaders = {}) {
    const response = await fetch(`${address}${path}`, {
      headers: {...developmentHeader, ...extraHeaders},
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    })

    return {status: response.status, data: response.status === 403 ? null : await response.json()}
  }

  const poll = (build = firstBuild) => call(`/poll?extension=${extensionId}&build=${build}`)
  assert.equal((await poll()).data.buildId, null)
  await writeFile(stamp, JSON.stringify({id: firstBuild}))
  await call('/target', target)
  assert.equal((await poll()).data.target.id, target.id)
  await call('/refreshed', {...target, buildId: firstBuild, status: 'refreshed'})
  assert.equal((await poll()).data.target, null)

  await rm(stamp)
  assert.equal((await poll(secondBuild)).data.buildId, null, 'partial builds never request a reload')
  await writeFile(stamp, JSON.stringify({id: secondBuild}))
  assert.equal((await poll()).data.buildId, secondBuild)
  assert.equal((await poll()).data.target, null, 'an old worker cannot refresh the test tab')
  assert.equal((await poll(secondBuild)).data.target, null, 'refreshes are spaced by thirty seconds')
  clock += 30000
  assert.equal((await poll(secondBuild)).data.target.id, target.id)
  assert.equal((await call('/refreshed', {...target, buildId: firstBuild, status: 'refreshed'})).status, 409)
  await call('/refreshed', {...target, buildId: secondBuild, status: 'refreshed'})
  assert.equal((await poll(secondBuild)).data.target, null)
  assert.equal((await call('/target', target, {Origin: 'https://example.com'})).status, 403)
  assert.equal((await call('/status')).data.connected, true)
  await call('/target', {id: null})
  assert.equal((await call('/status')).data.target, null)
})

test('a new completed build reloads the extension once without refreshing from the old worker', async () => {
  const client = clientFixture({status: {buildId: secondBuild, target}})
  await client.controller.ready
  assert.equal(client.reloads(), 1)
  assert.deepEqual(client.refreshed, [])
  await client.controller.check()
  assert.equal(client.reloads(), 1)
  client.controller.stop()
})

test('the loaded worker refreshes only its exact selected tab once, even after restarting', async () => {
  const status = {buildId: firstBuild, target}
  const client = clientFixture({status})
  await client.controller.ready
  await client.controller.check()
  assert.deepEqual(client.refreshed, [42])
  assert.equal(client.acknowledged[0].status, 'refreshed')
  client.controller.stop()
  const restarted = clientFixture({status, saved: client.stored['blackbox:development-reload']})
  await restarted.controller.ready
  assert.deepEqual(restarted.refreshed, [])
  assert.equal(restarted.acknowledged[0].status, 'refreshed')
  restarted.controller.stop()
})

test('navigating the selected tab elsewhere skips the refresh', async () => {
  const client = clientFixture({status: {buildId: firstBuild, target}, tab: {...target, url: 'https://www.instagram.com/direct/inbox/'}})
  await client.controller.ready
  assert.deepEqual(client.refreshed, [])
  assert.equal(client.acknowledged[0].status, 'skipped')
  client.controller.stop()
})

test('the refresh delay survives extension and server restarts', async () => {
  const client = clientFixture({status: {buildId: secondBuild, target}, buildId: secondBuild, saved: {refreshedAt: 90000}})
  await client.controller.ready
  assert.deepEqual(client.refreshed, [])
  client.setClock(120000)
  await client.controller.check()
  assert.deepEqual(client.refreshed, [42])
  client.controller.stop()
})

test('a stopped server leaves a reconnect alarm without a rapid polling loop', async () => {
  let online = false
  const client = clientFixture({request: async () => {
    if (!online) throw new Error('Server stopped')

    return {ok: true, json: async () => ({buildId: firstBuild})}
  }})
  await client.controller.ready
  assert.equal(client.callbacks.size, 0)
  assert.equal([...client.alarms.values()][0].periodInMinutes, 0.5)
  online = true
  await client.controller.check()
  assert.equal(client.callbacks.size, 1)
  client.controller.stop()
})
