import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createWhatsAppDownloadButtons, createWhatsAppPageObserver, describeWhatsAppMedia, downloadWhatsAppMedia, getWhatsAppStatusContext, isWhatsAppUrl} from '../resources/js/services/whatsapp-service.js'

const source = 'blob:https://web.whatsapp.com/12345678-1234-4321-8765-123456789abc'
const retained = 'blob:https://web.whatsapp.com/87654321-4321-4321-8765-123456789abc'
const sender = {frameId: 0, url: 'https://web.whatsapp.com/'}

function setGlobal(t, name, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, {configurable: true, writable: true, value})
  t.after(() => {
    if (original) Object.defineProperty(globalThis, name, original)
    else Reflect.deleteProperty(globalThis, name)
  })
}

function media(type = 'video/mp4') {
  return {...describeWhatsAppMedia(source, new Blob(['status bytes'], {type}), type.split('/')[0]), url: retained, width: 464, height: 832}
}

test('WhatsApp detection only accepts its HTTPS web app', () => {
  assert.equal(isWhatsAppUrl('https://web.whatsapp.com/'), true)
  for (const url of ['https://whatsapp.com/', 'http://web.whatsapp.com/', 'https://web.whatsapp.com.evil.test/', 'https://user:pass@web.whatsapp.com/', 'https://web.whatsapp.com:8443/', undefined]) {
    assert.equal(isWhatsAppUrl(url), false)
  }
})

test('status files retain their actual image/video format and blob identity', () => {
  for (const [mime, extension] of [['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'], ['image/gif', 'gif'], ['image/avif', 'avif'], ['video/mp4', 'mp4'], ['video/webm', 'webm'], ['video/quicktime', 'mov'], ['video/3gpp', '3gp']]) {
    const result = media(mime)
    assert.equal(result.filename, `whatsapp-status-12345678-1234-4321-8765-123456789abc.${extension}`)
    assert.equal(result.mime, mime)
  }
})

test('rejects empty files, thumbnails, foreign URLs and mismatched media types', () => {
  const blob = new Blob(['image'], {type: 'image/jpeg'})
  for (const url of ['data:image/jpeg;base64,AA==', 'https://cdn.whatsapp.net/encrypted.enc', source.replace('web.whatsapp.com', 'evil.test'), `${source}/../file`]) {
    assert.throws(() => describeWhatsAppMedia(url, blob, 'image'), /complete image or video/)
  }
  assert.throws(() => describeWhatsAppMedia(source, blob, 'video'), /complete image or video/)
  assert.throws(() => describeWhatsAppMedia(source, new Blob([], {type: 'image/jpeg'}), 'image'), /complete image or video/)
  assert.throws(() => describeWhatsAppMedia(source, new Blob(['<html>'], {type: 'text/html'}), 'image'), /complete image or video/)
})

function statusElement(overrides = {}) {
  const rect = {width: 400, height: 600, top: 100, left: 100, bottom: 700, right: 500}
  const scope = {}
  const container = {parentElement: scope, getBoundingClientRect: () => rect}

  return {tagName: 'IMG', src: source, currentSrc: source, complete: true, naturalWidth: 1000, naturalHeight: 1500,
    parentElement: container, getBoundingClientRect: () => rect, checkVisibility: () => true,
    closest: selector => selector === '[data-testid="status-image"]' ? scope : null, ...overrides}
}

test('only loaded, visible full status media receives a control; avatars and stale players are excluded', t => {
  setGlobal(t, 'innerHeight', 900)
  setGlobal(t, 'innerWidth', 1200)
  assert.equal(getWhatsAppStatusContext(statusElement()).source, source)
  assert.equal(getWhatsAppStatusContext(statusElement({closest: () => null})), null)
  assert.equal(getWhatsAppStatusContext(statusElement({src: 'data:image/jpeg;base64,AA==', currentSrc: ''})), null)
  assert.equal(getWhatsAppStatusContext(statusElement({complete: false})), null)
  assert.equal(getWhatsAppStatusContext(statusElement({src: retained})), null)
  assert.equal(getWhatsAppStatusContext(statusElement({checkVisibility: () => false})), null)
  assert.equal(getWhatsAppStatusContext(statusElement({getBoundingClientRect: () => ({width: 40, height: 40})})), null)
  assert.equal(getWhatsAppStatusContext(statusElement({getBoundingClientRect: () => ({width: 400, height: 600, top: 1000})})), null)
  const video = statusElement({tagName: 'VIDEO', readyState: 2, videoWidth: 464, videoHeight: 832})
  video.closest = selector => selector === '[data-testid="status-video"]' ? video.parentElement.parentElement : null
  assert.equal(getWhatsAppStatusContext(video).type, 'video')
  video.readyState = 0
  assert.equal(getWhatsAppStatusContext(video), null)
})

test('downloads wait for Chrome completion, retain the selected blob, and reject concurrent requests', async t => {
  const requests = []
  const listeners = new Set()
  let state = 'in_progress'
  let checked
  const inspected = new Promise(resolve => { checked = resolve })
  setGlobal(t, 'chrome', {downloads: {
    async download(options) { requests.push(options); return 42 },
    async search() { checked(); return [{state, fileSize: 100, mime: 'video/mp4'}] },
    onChanged: {addListener: listener => listeners.add(listener), removeListener: listener => listeners.delete(listener)},
  }})
  const pending = downloadWhatsAppMedia(media(), sender)
  await inspected
  let completed = false
  pending.then(() => { completed = true })
  assert.equal(completed, false)
  await assert.rejects(downloadWhatsAppMedia(media('image/jpeg'), sender), /current WhatsApp download/)
  state = 'complete'
  for (const listener of listeners) listener({id: 42, state: {current: state}})
  const result = await pending
  assert.equal(result.ok, true)
  assert.deepEqual(requests, [{url: retained, filename: 'whatsapp-status-12345678-1234-4321-8765-123456789abc.mp4', saveAs: false, conflictAction: 'uniquify'}])
  assert.equal(listeners.size, 0)
})

test('worker rejects foreign senders, arbitrary addresses, and unsafe filenames before saving', async () => {
  await assert.rejects(downloadWhatsAppMedia(media(), {...sender, frameId: 1}), /start from WhatsApp/)
  await assert.rejects(downloadWhatsAppMedia(media(), {...sender, url: 'https://example.org/'}), /start from WhatsApp/)
  await assert.rejects(downloadWhatsAppMedia({...media(), url: 'https://web.whatsapp.com/'}, sender), /media address/)
  await assert.rejects(downloadWhatsAppMedia({...media(), url: retained.replace('web.whatsapp.com', 'example.org')}, sender), /media address/)
  await assert.rejects(downloadWhatsAppMedia({...media(), filename: '../bad.mp4'}, sender), /filename/)
  await assert.rejects(downloadWhatsAppMedia({...media(), extension: 'exe'}, sender), /filename/)
})

test('failed and empty downloads do not report success and release the download lock', async t => {
  let item = {state: 'interrupted', error: 'USER_CANCELED'}
  setGlobal(t, 'chrome', {downloads: {
    async download() { return 1 }, async search() { return [item] },
    onChanged: {addListener() {}, removeListener() {}},
  }})
  await assert.rejects(downloadWhatsAppMedia(media(), sender), /USER_CANCELED/)
  item = {state: 'complete', fileSize: 0, mime: 'image/jpeg'}
  await assert.rejects(downloadWhatsAppMedia(media('image/jpeg'), sender), /empty file/)
  item = {state: 'complete', fileSize: 100, mime: 'image/jpeg'}
  assert.equal((await downloadWhatsAppMedia(media('image/jpeg'), sender)).ok, true)
})


test('page bridge retains the exact decrypted media until release and never requests a CDN', async t => {
  const listeners = new Map()
  let respond
  const page = {
    addEventListener(type, listener) { listeners.set(type, listener) },
    postMessage(message) { respond(message) },
  }
  setGlobal(t, 'window', page)
  setGlobal(t, 'location', {origin: 'https://web.whatsapp.com'})
  setGlobal(t, 'document', {querySelectorAll: () => [statusElement()]})
  setGlobal(t, 'innerHeight', 900)
  setGlobal(t, 'innerWidth', 1200)
  const fetchBlob = globalThis.fetch
  const requests = []
  const original = new Blob(['original image bytes'], {type: 'image/jpeg'})
  setGlobal(t, 'fetch', async url => {
    requests.push(url)
    return new Response(original)
  })
  createWhatsAppPageObserver()
  function dispatch(data) {
    listeners.get('message')({source: page, origin: location.origin, data})
  }
  function query(data) {
    return new Promise(resolve => {
      respond = resolve
      dispatch({type: 'BLACKBOX_WHATSAPP_QUERY', ...data})
    })
  }
  t.after(() => listeners.get('pagehide')())

  const missing = await query({requestId: 'missing', source: retained, mediaType: 'image'})
  assert.match(missing.error, /status changed/)
  assert.deepEqual(requests, [])
  const result = await query({requestId: 'image', source, mediaType: 'image'})
  assert.equal(result.media.filename, 'whatsapp-status-12345678-1234-4321-8765-123456789abc.jpg')
  assert.deepEqual(requests, [source])
  assert.equal(await (await fetchBlob(result.media.url)).text(), 'original image bytes')
  const busy = await query({requestId: 'second', source, mediaType: 'image'})
  assert.match(busy.error, /current WhatsApp download/)
  dispatch({type: 'BLACKBOX_WHATSAPP_RELEASE', requestId: 'image'})
  await assert.rejects(fetchBlob(result.media.url))
})

test('status controls move above captions and replies and return when those overlays disappear', t => {
  setGlobal(t, 'innerHeight', 900)
  setGlobal(t, 'innerWidth', 1200)
  const element = statusElement()
  const closest = element.closest
  let overlays = []
  element.closest = selector => selector === '[data-testid="status-player-uie"]' ? {querySelectorAll: () => overlays} : closest(selector)
  const overlay = bounds => ({getBoundingClientRect: () => bounds})

  assert.equal(getWhatsAppStatusContext(element).bottom, 12)
  overlays = [overlay({width: 400, height: 150, top: 550, bottom: 700, left: 100, right: 500})]
  assert.equal(getWhatsAppStatusContext(element).bottom, 174)
  overlays.push(overlay({width: 300, height: 30, top: 650, bottom: 680, left: 150, right: 450}))
  assert.equal(getWhatsAppStatusContext(element).bottom, 174)
  overlays.shift()
  assert.equal(getWhatsAppStatusContext(element).bottom, 74)
  overlays = [overlay({width: 400, height: 100, top: 750, bottom: 850, left: 100, right: 500})]
  assert.equal(getWhatsAppStatusContext(element).bottom, 12)
  overlays = []
  assert.equal(getWhatsAppStatusContext(element).bottom, 12)
})


test('reinjection disposes the previous controls and observers before mounting one replacement', t => {
  const hosts = new Set()
  const observers = []
  const element = statusElement({isConnected: true})
  const container = element.parentElement
  container.style = {position: ''}
  container.append = host => { hosts.add(host); host.isConnected = true }
  const document = new EventTarget()
  document.documentElement = {}
  document.querySelectorAll = selector => selector.startsWith('blackbox-') ? [...hosts] : [element]
  document.createElement = () => {
    const host = Object.assign(new EventTarget(), {style: {}, dataset: {}, attachShadow: () => ({}), remove() { hosts.delete(host); host.isConnected = false }})
    return host
  }
  const observer = class {
    constructor(callback) { this.callback = callback; this.disconnected = false; observers.push(this) }
    observe() {}
    unobserve() {}
    disconnect() { this.disconnected = true }
  }
  setGlobal(t, 'window', new EventTarget())
  setGlobal(t, 'document', document)
  setGlobal(t, 'MutationObserver', observer)
  setGlobal(t, 'ResizeObserver', observer)
  setGlobal(t, 'innerHeight', 900)
  setGlobal(t, 'innerWidth', 1200)
  setGlobal(t, 'getComputedStyle', () => ({position: 'static'}))
  let destroyed = 0
  const render = () => ({state: {}, destroy() { destroyed++ }})
  const disposeFirst = createWhatsAppDownloadButtons(render)
  t.after(disposeFirst)
  assert.equal(hosts.size, 1)
  document.dispatchEvent(new Event('load'))
  const disposeSecond = createWhatsAppDownloadButtons(render)
  t.after(disposeSecond)
  assert.equal(hosts.size, 1)
  assert.equal(destroyed, 1)
  assert.ok(observers.slice(0, 2).every(observer => observer.disconnected))
  observers[1].callback()
  disposeSecond()
  assert.equal(hosts.size, 0)
  assert.equal(destroyed, 2)
  assert.ok(observers.every(observer => observer.disconnected))
})

test('cached status videos use WhatsApp’s service-worker playback stream and preserve the message ID', async t => {
  const url = 'https://web.whatsapp.com/stream/video?key=false_status@broadcast_3AE968C5817B4A1EAB98549EEDD155B1_example@'
  const blob = new Blob(['video bytes'], {type: 'video/mp4'})
  const result = describeWhatsAppMedia(url, blob, 'video')
  assert.equal(result.filename, 'whatsapp-status-3AE968C5817B4A1EAB98549EEDD155B1.mp4')
  setGlobal(t, 'innerHeight', 900)
  setGlobal(t, 'innerWidth', 1200)
  const player = statusElement({tagName: 'VIDEO', src: url, currentSrc: url, readyState: 4})
  player.closest = selector => selector === '[data-testid="status-video"]' ? player.parentElement.parentElement : null
  assert.equal(getWhatsAppStatusContext(player).source, url)
  const requests = []
  setGlobal(t, 'chrome', {downloads: {
    async download(options) { requests.push(options); return 1 },
    async search() { return [{state: 'complete', fileSize: 100, mime: 'video/mp4'}] },
    onChanged: {addListener() {}, removeListener() {}},
  }})
  assert.equal((await downloadWhatsAppMedia({...result, url: retained}, sender)).ok, true)
  assert.equal(requests[0].filename, 'whatsapp-status-3AE968C5817B4A1EAB98549EEDD155B1.mp4')
  assert.equal(requests[0].url, retained)
  for (const source of [url.replace('web.whatsapp.com', 'example.org'), url.replace('/stream/video', '/api/media'), url.replace('3AE968C5817B4A1EAB98549EEDD155B1', '../bad')]) {
    assert.throws(() => describeWhatsAppMedia(source, blob, 'video'), /complete image or video/)
  }
})
