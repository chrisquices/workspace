import assert from 'node:assert/strict'
import {test} from 'node:test'
import {describeInstagramPost, downloadInstagramMedia, getInstagramMediaKey, getInstagramMediaUrl, getInstagramPostCode, getInstagramVideoSource, isInstagramUrl, mergeInstagramPosts, parseInstagramResponse, selectInstagramMedia} from '../resources/js/services/instagram-service.js'

const cdn = 'https://scontent.example.cdninstagram.com/v/t51.82787-15/'
const image = (name: string, width = 1080) => ({url: `${cdn}${name}.jpg?signature=keep-me`, width, height: width * 4 / 3})
const video = (name: string, width = 1080) => ({url: `${cdn}${name}.mp4?signature=keep-me`, width, height: width * 16 / 9})
const photo = (name: string) => ({media_type: 1, image_versions2: {candidates: [image(name, 320), image(name)]}})
const clip = (name: string) => ({media_type: 2, image_versions2: {candidates: [image(`${name}_poster`)]}, video_versions: [video(`${name}_small`, 720), video(name)]})

function fixture(children?: unknown[]) {
  return {code: 'DdRoui9iL7V', taken_at: 1789405686, user: {username: 'example.user'}, ...(children ? {carousel_media: children} : photo('single'))}
}

test('single images use the largest supplied candidate and retain the signed URL', () => {
  const media = describeInstagramPost(fixture())!.media[0]
  assert.equal(media.width, 1080)
  assert.equal(media.filename, '2026-09-14-example.user-DdRoui9iL7V.jpg')
  assert.match(media.url, /signature=keep-me$/)
})

test('a HEIC photo matches its own slide in a mixed carousel', () => {
  const url = 'https://instagram.example.fbcdn.net/v/t51.82787-15/first.heic?signature=keep-me'
  const first = {media_type: 1, image_versions2: {candidates: [{url, width: 1080, height: 1440}]}}
  const post = describeInstagramPost(fixture([first, clip('second')]))!
  const posts = new Map([[post.id, post]])
  const media = selectInstagramMedia(posts, {id: post.id, key: getInstagramMediaKey(url), type: 'image'})

  assert.equal(media?.index, 1)
  assert.equal(media?.filename, '2026-09-14-example.user-DdRoui9iL7V.heic')
  assert.equal(media?.url, url)
  assert.equal(getInstagramMediaUrl(url, 'video'), null)
})

test('single video chooses the largest progressive MP4 with its own preview identity', () => {
  const media = describeInstagramPost({...fixture(), ...clip('single')})!.media[0]
  assert.equal(media.type, 'video')
  assert.equal(media.width, 1080)
  assert.ok(media.keys.includes('single_poster'))
  assert.match(media.url, /single\.mp4\?/)
})

test('Home videos ignore small avatars when resolving their media source', () => {
  const rect = {x: 200, y: 100, width: 468, height: 285}
  const player = {poster: '', currentSrc: 'blob:https://www.instagram.com/current-video', src: '', getBoundingClientRect: () => rect}
  const avatar = {currentSrc: image('avatar').url, getBoundingClientRect: () => ({...rect, width: 32, height: 32})}
  const container = {querySelectorAll: () => [avatar]}
  assert.equal(getInstagramVideoSource(player, container), player.currentSrc)
  const post = describeInstagramPost({...fixture(), ...clip('single')})!
  const source = getInstagramVideoSource(player, container)
  const key = source.startsWith('blob:') ? '' : getInstagramMediaKey(source)
  assert.equal(selectInstagramMedia(new Map([[post.id, post]]), {id: post.id, key, type: 'video'})?.type, 'video')
})

test('full-frame video previews match while adjacent carousel previews do not', () => {
  const rect = {x: 200, y: 100, width: 468, height: 285}
  const player = {poster: '', currentSrc: 'blob:https://www.instagram.com/current-video', src: '', getBoundingClientRect: () => rect}
  const adjacent = {currentSrc: image('neighbor').url, getBoundingClientRect: () => ({...rect, x: rect.x + rect.width})}
  const preview = {currentSrc: image('matching_poster').url, getBoundingClientRect: () => ({...rect, width: rect.width + 1})}
  assert.equal(getInstagramVideoSource(player, {querySelectorAll: () => [adjacent]}), player.currentSrc)
  assert.equal(getInstagramVideoSource(player, {querySelectorAll: () => [adjacent, preview]}), preview.currentSrc)
  assert.equal(getInstagramVideoSource({...player, poster: image('explicit_poster').url}, {querySelectorAll: () => [preview]}), image('explicit_poster').url)
})

for (const [name, children] of [
  ['images', [photo('one'), photo('two')]],
  ['videos', [clip('one'), clip('two')]],
  ['mixed media', [photo('one'), clip('two'), photo('three'), clip('four')]],
] as const) {
  test(`${name} carousels preserve each attachment's identity, type, and filename index`, () => {
    const post = describeInstagramPost(fixture([...children]))!
    assert.equal(post.count, children.length)
    assert.equal(post.media.length, children.length)
    assert.deepEqual(post.media.map(media => media.index), children.map((_, index) => index + 1))
    assert.match(post.media[1].filename, /-2\.(jpg|mp4)$/)

    for (const media of post.media) {
      assert.equal(selectInstagramMedia(new Map([[post.id, post]]), {id: post.id, key: media.keys[0], type: media.type})?.filename, media.filename)
    }
  })
}

test('blob videos select an explicit slide; ambiguous or mismatching media never falls back', () => {
  const post = describeInstagramPost(fixture([clip('one'), clip('two')]))!
  const posts = new Map([[post.id, post]])
  assert.equal(selectInstagramMedia(posts, {id: post.id, key: '', index: 2, type: 'video'})?.index, 2)
  assert.equal(selectInstagramMedia(posts, {id: post.id, key: '', type: 'video'}), null)
  assert.equal(selectInstagramMedia(posts, {id: post.id, key: 'unrelated', index: 2, type: 'video'}), null)
  assert.equal(selectInstagramMedia(posts, {id: 'OtherPost', key: 'one', type: 'video'}), null)
  const single = describeInstagramPost({...fixture(), ...clip('only')})!
  assert.equal(selectInstagramMedia(new Map([[single.id, single]]), {id: single.id, key: '', type: 'video'})?.index, 1)
})

test('partial and thumbnail-only updates cannot replace video details or higher image quality', () => {
  const complete = describeInstagramPost(fixture([photo('one'), clip('two')]))!
  const partial = describeInstagramPost(fixture([{...photo('one'), image_versions2: {candidates: [image('one', 320)]}}, photo('two_poster')]))!
  const merged = mergeInstagramPosts(complete, partial)
  assert.equal(merged.media[0].width, 1080)
  assert.equal(merged.media[1].type, 'video')
  assert.equal(merged.media[1].index, 2)
  assert.equal(mergeInstagramPosts(merged, describeInstagramPost(fixture([photo('one')]))!).media.length, 2)
})

test('legacy GraphQL sidecars inherit the parent owner, date and shortcode', () => {
  const post = describeInstagramPost({shortcode: 'LegacyCode', owner: {username: 'legacy'}, taken_at_timestamp: 1789405686, edge_sidecar_to_children: {edges: [
    {node: {is_video: false, display_resources: [{src: image('legacy', 640).url, config_width: 640, config_height: 960}, {src: image('legacy').url, config_width: 1080, config_height: 1440}]}},
    {node: {is_video: true, video_url: video('legacy_clip').url, dimensions: {width: 1080, height: 1920}}},
  ]}})!
  assert.equal(post.media[0].width, 1080)
  assert.equal(post.media[1].filename, '2026-09-14-legacy-LegacyCode-2.mp4')
})

test('unsupported carousel items retain later attachment numbers', () => {
  const post = describeInstagramPost(fixture([{}, photo('second')]))!
  assert.equal(post.count, 2)
  assert.equal(post.media.length, 1)
  assert.equal(post.media[0].index, 2)
})

test('media keys survive CDN host changes and response parsing supports incremental JSON', () => {
  assert.equal(getInstagramMediaKey(image('same').url), getInstagramMediaKey('https://instagram.example.fbcdn.net/v/t51.82787-15/same.jpg?different=yes'))
  assert.deepEqual(parseInstagramResponse('for (;;);{"data":1}\n{"data":2}'), [{data: 1}, {data: 2}])
  assert.deepEqual(parseInstagramResponse('<html>Too many requests</html>'), [])
})

test('rejects hostile URLs, unsafe authors, absent dates and cross-type media', () => {
  assert.equal(isInstagramUrl('https://www.instagram.com/p/Example/'), true)
  assert.equal(isInstagramUrl('https://instagram.com.example.org/'), false)
  assert.equal(getInstagramMediaUrl('https://cdninstagram.com.example.org/photo.jpg', 'image'), null)
  assert.equal(getInstagramMediaUrl('https://user:pass@scontent.cdninstagram.com/photo.jpg', 'image'), null)
  assert.equal(getInstagramMediaUrl(image('photo').url, 'video'), null)
  assert.equal(getInstagramMediaUrl(video('video').url, 'image'), null)
  assert.equal(describeInstagramPost({...fixture(), user: {username: '../bad'}}), null)
  assert.equal(describeInstagramPost({...fixture(), taken_at: 0}), null)
})

test('downloads verify completion, serialize requests, and reject incorrect senders and filenames', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'chrome')
  const requests: any[] = []
  let release: () => void = () => {}
  let delayed = false
  Object.defineProperty(globalThis, 'chrome', {configurable: true, value: {downloads: {
    async download(options: unknown) {
      requests.push(options)

      if (delayed) {
await new Promise<void>(resolve => {
 release = resolve 
})
}

      return requests.length
    },
    async search() {
 return [{state: 'complete', fileSize: 1024, mime: 'video/mp4'}] 
},
    onChanged: {addListener() {}, removeListener() {}},
  }}})
  const sender = {frameId: 0, url: 'https://www.instagram.com/'}
  const media = describeInstagramPost(fixture([photo('one'), clip('two')]))!.media

  try {
    assert.equal((await downloadInstagramMedia(media[0], sender)).ok, true)
    delayed = true
    const running = downloadInstagramMedia(media[1], sender)
    await assert.rejects(downloadInstagramMedia(media[0], sender), /current Instagram download/)
    release()
    await running
    assert.equal(requests.length, 2)
    await assert.rejects(downloadInstagramMedia(media[0], {...sender, frameId: 1}), /start from Instagram/)
    await assert.rejects(downloadInstagramMedia(media[0], {...sender, url: 'https://example.org'}), /start from Instagram/)
    await assert.rejects(downloadInstagramMedia({...media[0], filename: '../bad.jpg'}, sender), /filename/)
  } finally {
    if (original) Object.defineProperty(globalThis, 'chrome', original)
    else Reflect.deleteProperty(globalThis, 'chrome')
  }
})


test('post routes distinguish reels from audio pages and support profile-prefixed permalinks', () => {
  assert.equal(getInstagramPostCode('https://www.instagram.com/p/DdRoui9iL7V/?img_index=4'), 'DdRoui9iL7V')
  assert.equal(getInstagramPostCode('/catl0verr69/reel/Db1hTZlIdmC/'), 'Db1hTZlIdmC')
  assert.equal(getInstagramPostCode('/reels/audio/123456789/'), '')
  assert.equal(getInstagramPostCode('/p/DdRoui9iL7V/c/123456789/'), '')
})
