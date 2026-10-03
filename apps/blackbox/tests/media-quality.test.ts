import assert from 'node:assert/strict'
import {test} from 'node:test'
import {getInstagramDashCandidates, describeInstagramPost, downloadInstagramMedia} from '../resources/js/services/instagram-service.js'
import {describeTikTokVideo, downloadTikTokVideo} from '../resources/js/services/tiktok-service.js'
import {describeXPost, downloadXMedia} from '../resources/js/services/x-service.js'
import {tryMediaCandidates} from '../resources/js/services/media-download-service.js'

const cdn = 'https://video.example.fbcdn.net/'
const representation = (name: string, width: number, bandwidth: number) => `<Representation mimeType="${width ? 'video' : 'audio'}/mp4" width="${width}" height="${width * 16 / 9}" bandwidth="${bandwidth}"><BaseURL>${cdn}${name}.mp4?a=1&amp;b=2</BaseURL><SegmentBase indexRange="800-900"><Initialization range="0-799"/></SegmentBase></Representation>`
const manifest = `<MPD type="static"><Period><AdaptationSet contentType="video">${representation('medium', 720, 800000)}${representation('best', 1080, 2000000)}</AdaptationSet><AdaptationSet contentType="audio">${representation('audio', 0, 128000)}</AdaptationSet></Period></MPD>`

test('Instagram defaults to 1080p plus audio, retaining 720p MP4 and all lower alternatives', () => {
  const post = describeInstagramPost({code: 'TestReel123', user: {username: 'example'}, taken_at: 1789405686, media_type: 2, video_dash_manifest: manifest, video_versions: [{url: `${cdn}progressive.mp4`, width: 720, height: 1280}]})!
  const media = post.media[0]
  assert.equal(media.width, 1080)
  assert.equal(media.kind, 'dash')
  assert.equal(media.audio.length, 1)
  assert.match(media.url, /a=1&b=2$/)
  assert.equal(media.candidates.length, 3)
  assert.ok(media.candidates.some(candidate => candidate.url.endsWith('progressive.mp4')))
})

test('encrypted, segmented, partial, dynamic, and incomplete audio manifests do not produce silent downloads', () => {
  assert.deepEqual(getInstagramDashCandidates(manifest.replace('<Period>', '<Period><ContentProtection/>')), [])
  assert.deepEqual(getInstagramDashCandidates(manifest.replace('type="static"', 'type="dynamic"')), [])
  assert.deepEqual(getInstagramDashCandidates(manifest.replace('SegmentBase', 'SegmentTemplate')), [])
  assert.deepEqual(getInstagramDashCandidates(manifest.replace(`${cdn}audio.mp4`, 'https://evil.example/audio.mp4')), [])
  assert.equal(getInstagramDashCandidates(manifest.replace(/<AdaptationSet contentType="audio">[\s\S]*?<\/AdaptationSet>/, '')).length, 2)
})

test('quality fallback tries each unique address once and reports the successful quality', async () => {
  const attempted: string[] = []
  const progress: string[] = []
  const candidates = [{url: 'best', width: 1080, height: 1920}, {url: 'best', width: 1080, height: 1920}, {url: 'next', width: 720, height: 1280}]
  const result = await tryMediaCandidates(candidates, async candidate => {
    attempted.push(candidate.url)

    if (candidate.url === 'best') throw new Error('Unavailable')

    return {id: 2}
  }, message => progress.push(message.status))
  assert.deepEqual(attempted, ['best', 'next'])
  assert.equal(result.width, 720)
  assert.match(progress[1], /failed: Unavailable/)
  assert.match(progress[2], /next quality/)
  await assert.rejects(tryMediaCandidates(candidates, async () => {
    throw Object.assign(new Error('Canceled'), {retryable: false})
  }), /Canceled/)
})

test('TikTok, X and Instagram downloads advance from unavailable highest quality to the next variant', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'chrome')
  const requests: any[] = []
  Object.defineProperty(globalThis, 'chrome', {configurable: true, value: {downloads: {
    async download(options: any) {
      requests.push(options)

      if (options.url.includes('best')) throw new Error('Unavailable')

      return requests.length
    },
    async search() {
      return [{state: 'complete', fileSize: 1000, mime: 'video/mp4'}]
    },
    onChanged: {addListener() {}, removeListener() {}},
  }}})

  try {
    const tiktok = describeTikTokVideo({id: '7685482278990040323', createTime: 1789405686, author: 'example', video: {bitrateInfo: [
      {PlayAddr: {UrlList: ['https://video.tiktok.com/next.mp4'], Width: 720, Height: 1280}},
      {PlayAddr: {UrlList: ['https://video.tiktok.com/best.mp4'], Width: 1080, Height: 1920}},
    ]}})!
    assert.equal((await downloadTikTokVideo(tiktok, {frameId: 0, url: 'https://www.tiktok.com/'})).width, 720)
    const x = describeXPost({id_str: '1234567890123456789', user: {screen_name: 'example'}, created_at: '2026-09-14T12:00:00Z', extended_entities: {media: [{type: 'video', media_url_https: 'https://pbs.twimg.com/media/preview.jpg', video_info: {variants: [
      {content_type: 'video/mp4', url: 'https://video.twimg.com/1080x1920/best.mp4', bitrate: 2000000},
      {content_type: 'video/mp4', url: 'https://video.twimg.com/720x1280/next.mp4', bitrate: 1000000},
    ]}}]}})!.media[0]
    assert.equal((await downloadXMedia(x, {frameId: 0, url: 'https://x.com/'})).width, 720)
    const instagram = describeInstagramPost({code: 'TestReel123', user: {username: 'example'}, taken_at: 1789405686, media_type: 2, video_versions: [
      {url: `${cdn}best.mp4`, width: 1080, height: 1920}, {url: `${cdn}next.mp4`, width: 720, height: 1280},
    ]})!.media[0]
    assert.equal((await downloadInstagramMedia(instagram, {frameId: 0, url: 'https://www.instagram.com/'})).width, 720)
    assert.equal(requests.length, 6)
  } finally {
    if (original) Object.defineProperty(globalThis, 'chrome', original)
    else Reflect.deleteProperty(globalThis, 'chrome')
  }
})

test('failed DASH assembly falls back to the complete 720p MP4 and releases its offscreen document', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'chrome')
  const attempts: string[] = []
  let opened = false
  let closed = 0
  Object.defineProperty(globalThis, 'chrome', {configurable: true, value: {
    runtime: {
      id: 'test-extension',
      getURL: (path: string) => `chrome-extension://test-extension/${path}`,
      getContexts: async () => opened ? [{}] : [],
      sendMessage: async (message: any) => {
        attempts.push(message.candidate.url)

        return {ok: false, error: 'Unsupported track layout'}
      },
    },
    offscreen: {
      createDocument: async () => {
        opened = true
      },
      closeDocument: async () => {
        opened = false
        closed++
      },
    },
    downloads: {
      download: async (options: any) => {
        attempts.push(options.url)

        return 1
      },
      search: async () => [{state: 'complete', fileSize: 2048, mime: 'video/mp4'}],
      onChanged: {addListener() {}, removeListener() {}},
    },
  }})

  try {
    const media = describeInstagramPost({code: 'TestReel123', user: {username: 'example'}, taken_at: 1789405686, media_type: 2,
      video_dash_manifest: manifest, video_versions: [{url: `${cdn}progressive.mp4`, width: 720, height: 1280}]})!.media[0]
    const result = await downloadInstagramMedia(media, {frameId: 0, url: 'https://www.instagram.com/'})
    assert.equal(result.width, 720)
    assert.match(attempts[0], /best\.mp4/)
    assert.equal(attempts.at(-1), `${cdn}progressive.mp4`)
    assert.equal(closed, 1)
    assert.equal(new Set(attempts).size, attempts.length)
  } finally {
    if (original) Object.defineProperty(globalThis, 'chrome', original)
    else Reflect.deleteProperty(globalThis, 'chrome')
  }
})

test('X original images retain only their own supplied size fallbacks', () => {
  const post = describeXPost({id_str: '1234567890123456789', user: {screen_name: 'example'}, created_at: '2026-09-14T12:00:00Z', extended_entities: {media: [{
    type: 'photo', media_url_https: 'https://pbs.twimg.com/media/example.jpg', sizes: {small: {w: 340, h: 600}, large: {w: 1080, h: 1920}},
  }]}})!
  assert.deepEqual(post.media[0].candidates.map(candidate => new URL(candidate.url).searchParams.get('name')), ['orig', 'large', 'small'])
})
