import assert from 'node:assert/strict'
import {test} from 'node:test'
import {describeXPost, downloadXMedia, getOriginalXImage, isXUrl, isXVideoUrl, selectXMedia} from '../resources/js/services/x-service.js'

function fixture() {
  return {
    rest_id: '2100619290823344238',
    core: {user_results: {result: {core: {screen_name: 'example'}}}},
    legacy: {
      created_at: 'Thu Sep 17 16:14:01 +0000 2026',
      extended_entities: {media: [
        {type: 'photo', media_url_https: 'https://pbs.twimg.com/media/test_photo.jpg'},
        {type: 'video', media_url_https: 'https://pbs.twimg.com/amplify_video_thumb/123/img/poster.jpg', video_info: {variants: [
          {content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/amplify_video/123/pl/master.m3u8'},
          {content_type: 'video/mp4', bitrate: 8000000, url: 'https://video.twimg.com/amplify_video/123/vid/avc1/1280x720/720.mp4'},
          {content_type: 'video/mp4', bitrate: 4000000, url: 'https://video.twimg.com/amplify_video/123/vid/avc1/1920x1080/1080.mp4'},
        ]}},
      ]},
    },
  }
}

test('original images preserve format and replace resized image parameters', () => {
  assert.deepEqual(getOriginalXImage('https://pbs.twimg.com/media/example?format=png&name=small'), {url: 'https://pbs.twimg.com/media/example?format=png&name=orig', extension: 'png'})
  assert.equal(getOriginalXImage('https://pbs.twimg.com/media/example.jpg')?.url, 'https://pbs.twimg.com/media/example?format=jpg&name=orig')
  assert.equal(getOriginalXImage('https://pbs.twimg.com/profile_images/avatar.jpg'), null)
})

test('mixed media chooses resolution before bitrate and preserves attachment order', () => {
  const post = describeXPost(fixture())!
  assert.equal(post.media.length, 2)
  assert.equal(post.media[0].filename, '2026-09-17-example-2100619290823344238.jpg')
  assert.equal(post.media[1].filename, '2026-09-17-example-2100619290823344238-2.mp4')
  assert.equal(post.media[1].resolution, 1080)
  assert.match(post.media[1].url, /1080\.mp4$/)
})

test('legacy user metadata and animated GIF MP4s remain supported', () => {
  const item = fixture()
  const post = describeXPost({...item, core: {user_results: {result: {legacy: {screen_name: 'legacy_user'}}}}, legacy: {
    ...item.legacy, extended_entities: {media: [{type: 'animated_gif', media_url_https: 'https://pbs.twimg.com/tweet_video_thumb/gif.jpg', video_info: {variants: [
      {content_type: 'video/mp4', url: 'https://video.twimg.com/tweet_video/gif.mp4'},
    ]}}]},
  }})!
  assert.equal(post.media[0].username, 'legacy_user')
  assert.equal(post.media[0].extension, 'mp4')
})

test('quoted media resolves by its own URL and does not select an unrelated video', () => {
  const post = describeXPost(fixture())!
  const posts = new Map([[post.id, post]])
  assert.equal(selectXMedia(posts, {id: '2100000000000000000', key: post.media[1].key})?.id, post.id)
  assert.equal(selectXMedia(posts, {id: post.id, key: 'pbs.twimg.com/media/unrelated'}), null)
})

test('rejects missing dates, unsafe authors, non-media URLs, and hostile domains', () => {
  const item = fixture()
  assert.equal(describeXPost({...item, legacy: {...item.legacy, created_at: ''}}), null)
  assert.equal(describeXPost({...item, core: {user_results: {result: {core: {screen_name: '../unsafe'}}}}}), null)
  assert.equal(getOriginalXImage('https://pbs.twimg.com.example.org/media/test.jpg'), null)
  assert.equal(isXVideoUrl('https://video.twimg.com.example.org/video.mp4'), false)
  assert.equal(isXVideoUrl('https://user:pass@video.twimg.com/video.mp4'), false)
  assert.equal(isXVideoUrl('https://video.twimg.com/video.m3u8'), false)
  assert.equal(isXUrl('https://twitter.com/home'), true)
  assert.equal(isXUrl('https://x.com.example.org/home'), false)
})

test('saves both original photos and the chosen MP4 and confirms completion', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'chrome')
  const requested: {url: string; filename: string}[] = []
  Object.defineProperty(globalThis, 'chrome', {configurable: true, value: {downloads: {
    async download(options: {url: string; filename: string}) {
      requested.push(options)

      return requested.length
    },
    async search({id}: {id: number}) {
      return [{state: 'complete', fileSize: 1024, mime: id === 1 ? 'image/jpeg' : 'video/mp4'}]
    },
    onChanged: {addListener() {}, removeListener() {}},
  }}})

  try {
    for (const media of describeXPost(fixture())!.media) {
      assert.equal((await downloadXMedia(media, {frameId: 0, url: 'https://x.com/home'})).ok, true)
    }

    assert.match(requested[0].url, /name=orig$/)
    assert.match(requested[1].url, /1080\.mp4$/)
  } finally {
    if (original) Object.defineProperty(globalThis, 'chrome', original)
    else Reflect.deleteProperty(globalThis, 'chrome')
  }
})

test('rejects cross-site senders, frames, resized photos, and forged filenames', async () => {
  const photo = describeXPost(fixture())!.media[0]
  const sender = {frameId: 0, url: 'https://x.com/home'}
  await assert.rejects(downloadXMedia(photo, {...sender, frameId: 1}), /start from X/)
  await assert.rejects(downloadXMedia(photo, {...sender, url: 'https://example.org/'}), /start from X/)
  await assert.rejects(downloadXMedia({...photo, url: photo.url.replace('orig', 'small')}, sender), /original X media/)
  await assert.rejects(downloadXMedia({...photo, filename: '../image.jpg'}, sender), /filename/)
})
