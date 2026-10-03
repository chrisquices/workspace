import assert from 'node:assert/strict'
import {test} from 'node:test'
import {describeTikTokVideo, downloadTikTokVideo, isTikTokMediaUrl} from '../resources/js/services/tiktok-service.js'

function fixture() {
  return {
    id: '7685482278990040323',
    createTime: 1750000000,
    author: {uniqueId: 'rynkerbelle'},
    video: {
      width: 720,
      height: 1280,
      bitrate: 900000,
      playAddr: 'https://v16.tiktokcdn.com/base',
      downloadAddr: 'https://v16.tiktokcdn.com/watermark',
      bitrateInfo: [
        {Bitrate: 2500000, GearName: 'normal_1080_0', PlayAddr: {Width: 1080, Height: 1920, UrlList: ['https://v16.tiktokcdn.com/best']}},
        {Bitrate: 3000000, GearName: 'normal_720_0', PlayAddr: {Width: 720, Height: 1280, UrlList: ['https://v16.tiktokcdn.com/lower-resolution']}},
      ],
    },
  }
}

test('chooses the highest available resolution before bitrate', () => {
  const video = describeTikTokVideo(fixture())
  assert.equal(video?.candidates[0].resolution, 1080)
  assert.equal(video?.candidates[0].urls[0], 'https://v16.tiktokcdn.com/best')
})

test('same-resolution streams use bitrate even when one omits dimensions', () => {
  const item = fixture()
  item.video.bitrateInfo.push({Bitrate: 4000000, GearName: 'normal_1080_1', PlayAddr: {Width: 0, Height: 0, UrlList: ['https://v16.tiktokcdn.com/highest-bitrate']}})
  assert.equal(describeTikTokVideo(item)?.candidates[0].urls[0], 'https://v16.tiktokcdn.com/highest-bitrate')
})

test('uses the upload date and preserves the original video ID exactly', () => {
  const video = describeTikTokVideo(fixture())
  assert.equal(video?.filename, '2025-06-15-rynkerbelle-7685482278990040323.mp4')
  assert.equal(video?.id, '7685482278990040323')
})

test('never falls back to the watermarked download address', () => {
  const item = fixture()
  assert.ok(describeTikTokVideo(item)?.candidates.every((candidate) => !candidate.urls.includes(item.video.downloadAddr)))
  item.video.playAddr = ''
  item.video.bitrateInfo = []
  assert.equal(describeTikTokVideo(item), null)
})

test('rejects unknown upload dates and unsafe author filenames', () => {
  const item = fixture()
  assert.equal(describeTikTokVideo({...item, createTime: 0}), null)
  assert.equal(describeTikTokVideo({...item, author: {uniqueId: '../somewhere'}}), null)
})

test('only accepts HTTPS media addresses on the known first-party CDN domains', () => {
  assert.equal(isTikTokMediaUrl('https://v16-webapp-prime.tiktok.com/video'), true)
  assert.equal(isTikTokMediaUrl('https://tiktokcdn.com.example.org/video'), false)
  assert.equal(isTikTokMediaUrl('http://v16.tiktokcdn.com/video'), false)
  assert.equal(isTikTokMediaUrl('https://user:password@tiktok.com/video'), false)
  assert.equal(isTikTokMediaUrl('data:video/mp4,test'), false)
})

test('downloads the selected player on feed URLs and preserves its filename', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'chrome')
  const requested: {url: string; filename: string}[] = []
  Object.defineProperty(globalThis, 'chrome', {configurable: true, value: {
    downloads: {
      async download(options: {url: string; filename: string}) {
        requested.push(options)

        return 1
      },
      async search() {
        return [{state: 'complete', fileSize: 1024, mime: 'video/mp4'}]
      },
      onChanged: {addListener() {}, removeListener() {}},
    },
  }})

  try {
    const video = describeTikTokVideo(fixture())
    const result = await downloadTikTokVideo(video, {frameId: 0, url: 'https://www.tiktok.com/'})
    assert.equal(result.ok, true)
    assert.equal(requested[0].url, 'https://v16.tiktokcdn.com/best')
    assert.equal(requested[0].filename, '2025-06-15-rynkerbelle-7685482278990040323.mp4')
  } finally {
    if (original) Object.defineProperty(globalThis, 'chrome', original)
    else Reflect.deleteProperty(globalThis, 'chrome')
  }
})

test('rejects non-TikTok pages, subframes, and forged video filenames', async () => {
  const video = describeTikTokVideo(fixture())
  await assert.rejects(downloadTikTokVideo(video, {frameId: 0, url: 'https://example.org/'}), /TikTok player/)
  await assert.rejects(downloadTikTokVideo(video, {frameId: 1, url: 'https://www.tiktok.com/'}), /TikTok player/)
  await assert.rejects(downloadTikTokVideo({...video, id: '../bad'}, {frameId: 0, url: 'https://www.tiktok.com/'}), /filename/)
  await assert.rejects(downloadTikTokVideo({...video, filename: '../video.mp4'}, {frameId: 0, url: 'https://www.tiktok.com/'}), /filename/)
})
