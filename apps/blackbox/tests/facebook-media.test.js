import assert from 'node:assert/strict';
import {test} from 'node:test';
import {collectFacebookMedia, createFacebookPageObserver, describeFacebookMedia, downloadFacebookMedia, getFacebookMediaId, isFacebookUrl, selectFacebookMedia} from '../resources/js/services/facebook-service.js';
import {fetchMetaMediaTrack} from '../resources/js/services/meta-media-service.js';

const cdn = 'https://scontent.example.fbcdn.net/';
const id = '1992881044764232';
const actor = {id: '100081783064635', name: 'Example', url: 'https://www.facebook.com/example.user'};
const seconds = 1789708449;
const representation = (name, width, height, bitrate) => `<Representation mimeType="${width ? 'video' : 'audio'}/mp4" width="${width}" height="${height}" bandwidth="${bitrate}"><BaseURL>${cdn}${name}.mp4?a=1&amp;b=2</BaseURL><SegmentBase indexRange="800-900"><Initialization range="0-799"/></SegmentBase></Representation>`;
const manifest = `<MPD type="static"><Period><AdaptationSet contentType="video">${representation('best', 1080, 1920, 2000000)}${representation('medium', 720, 1280, 800000)}</AdaptationSet><AdaptationSet contentType="audio">${representation('audio', 0, 0, 96000)}</AdaptationSet></Period></MPD>`;

function video() {
    return {__typename: 'Video', id, width: 1080, height: 1920, first_frame_thumbnail: `${cdn}poster.jpg?signature=keep`, owner: {id: actor.id},
        videoDeliveryResponseFragment: {videoDeliveryResponseResult: {
            dash_manifests: [{manifest_xml: manifest}], progressive_urls: [
                {metadata: {quality: 'SD'}, progressive_url: `${cdn}sd.mp4`},
                {metadata: {quality: 'HD'}, progressive_url: `${cdn}hd.mp4`},
            ],
        }},
    };
}

function story(media = video()) {
    return {__typename: 'Story', actors: [actor], creation_time: seconds, attachments: [{media}]};
}

test('Facebook routes include feed permalinks, watch, reels and photos without accepting other sites', () => {
    assert.equal(isFacebookUrl('https://www.facebook.com/'), true);
    assert.equal(isFacebookUrl('https://facebook.com.example.org/'), false);
    assert.equal(getFacebookMediaId(`/reel/${id}/`), id);
    assert.equal(getFacebookMediaId(`/example/videos/title/${id}/`), id);
    assert.equal(getFacebookMediaId(`/watch/?v=${id}`), id);
    assert.equal(getFacebookMediaId(`/photo.php?fbid=${id}`), id);
    assert.equal(getFacebookMediaId(`https://example.org/reel/${id}/`), '');
});

test('Facebook videos use their story author and upload date, with DASH before lower complete MP4s', () => {
    const records = collectFacebookMedia(story());
    const media = selectFacebookMedia(records, {key: 'poster', type: 'video'});
    assert.equal(media.id, id);
    assert.equal(media.filename, `2026-09-18-example.user-${id}.mp4`);
    assert.equal(media.width, 1080);
    assert.equal(media.kind, 'dash');
    assert.equal(media.audio.length, 1);
    assert.match(media.url, /a=1&b=2$/);
    assert.equal(media.candidates.length, 4);
    assert.equal(media.candidates.at(-1).resolution, 360);
});

test('partial updates retain stream variants and alternate poster identities', () => {
    const records = collectFacebookMedia(story());
    collectFacebookMedia(story({__typename: 'Video', id, preferred_thumbnail: {image: {uri: `${cdn}alternate.jpg`}}}), records);
    const media = selectFacebookMedia(records, {key: 'alternate', type: 'video'});
    assert.equal(media.candidates.length, 4);
    assert.ok(media.keys.includes('poster'));
    assert.equal(selectFacebookMedia(records, {id: '99999999999', key: 'poster', type: 'video'}), null);
    assert.equal(selectFacebookMedia(records, {key: '', type: 'video'}), null);
});

test('viewer profile details enrich an owner stored in a separate JSON branch', () => {
    const records = collectFacebookMedia({media: {...video(), creation_time: seconds}, profile: {__typename: 'User', ...actor}});
    const media = selectFacebookMedia(records, {id, key: 'poster', type: 'video'});
    assert.equal(media.filename, `2026-09-18-example.user-${id}.mp4`);
    collectFacebookMedia({__typename: 'Video', id, owner: {id: actor.id}}, records);
    assert.equal(selectFacebookMedia(records, {id, key: 'poster', type: 'video'}).username, 'example.user');
});

test('single and multi-photo attachments keep their own IDs and largest supplied images', () => {
    const photos = [0, 1, 2].map(index => ({__typename: 'Photo', id: String(Number(id) + index), image: {uri: `${cdn}small-${index}.jpg`, width: 320, height: 400}, large_image: {uri: `${cdn}large-${index}.jpg`, width: 2048, height: 2560}}));
    const records = collectFacebookMedia({...story(), attachments: photos.map(media => ({media}))});

    for (const [index, photo] of photos.entries()) {
        const media = selectFacebookMedia(records, {id: photo.id, key: `small-${index}`, type: 'image'});
        assert.equal(media.width, 2048);
        assert.equal(media.filename, `2026-09-18-example.user-${photo.id}.jpg`);
    }
});

test('shared posts do not use the sharing author or sharing date for another owner’s media', () => {
    const media = describeFacebookMedia({...video(), owner: {id: '100000000001'}}, {actor, seconds});
    assert.equal(media.date, '');
    assert.equal(media.username, '100000000001');
    assert.equal(selectFacebookMedia(new Map([[id, media]]), {id, key: '', type: 'video'}), null);
    assert.equal(describeFacebookMedia({...video(), is_live_streaming: true}, {actor, seconds}), null);
    // Facebook includes generic DRM configuration even for unencrypted public playback.
    assert.equal(describeFacebookMedia({...video(), drm_info: '{"video_license_uri_map":{}}'}, {actor, seconds}).candidates.length, 4);
});

test('legacy video addresses and numeric profiles still produce valid filenames', () => {
    const records = collectFacebookMedia({__typename: 'Video', id, owner: {id: actor.id, url: `https://www.facebook.com/profile.php?id=${actor.id}`}, publish_time: seconds, width: 1920, height: 1080,
        videoDeliveryLegacyFields: {browser_native_hd_url: `${cdn}legacy-hd.mp4`, browser_native_sd_url: `${cdn}legacy-sd.mp4`},
    });
    const media = selectFacebookMedia(records, {id, key: '', type: 'video'});
    assert.equal(media.filename, `2026-09-18-${actor.id}-${id}.mp4`);
    assert.equal(media.candidates.length, 2);
    assert.equal(media.width, 1280);
});

test('streamed JSON scripts are retried after their remaining text arrives', (context) => {
    const script = {textContent: '{"__typename":"Story",'};
    const replies = [];
    let receive;
    let mutation;
    const page = {fetch: async () => ({}), addEventListener: (_name, listener) => receive = listener, postMessage: message => replies.push(message)};
    const globals = {
        window: page,
        location: {origin: 'https://www.facebook.com'},
        document: {documentElement: {}, querySelectorAll: () => [script]},
        XMLHttpRequest: class {
            open() {}
        },
        MutationObserver: class {
            constructor(callback) {
                mutation = callback;
            }
            observe() {}
        },
    };

    for (const [name, value] of Object.entries(globals)) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, {configurable: true, value});
        context.after(() => {
            if (previous) Object.defineProperty(globalThis, name, previous);
            else Reflect.deleteProperty(globalThis, name);
        });
    }

    createFacebookPageObserver();
    script.textContent = JSON.stringify(story());
    mutation();
    receive({source: page, origin: 'https://www.facebook.com', data: {type: 'BLACKBOX_FACEBOOK_QUERY', requestId: 'test', id, key: 'poster', mediaType: 'video'}});
    assert.equal(replies[0].media.filename, `2026-09-18-example.user-${id}.mp4`);
});

test('Meta tracks follow CDN redirects and accept only complete media responses', async () => {
    const response = (options = {}) => ({ok: true, status: 200, url: `${cdn}redirected.mp4`, headers: new Headers({'content-type': 'video/mp4'}), arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer, ...options});
    const bytes = await fetchMetaMediaTrack(`${cdn}original.mp4`, async (_url, options) => {
        assert.equal(options.redirect, 'follow');
        assert.equal(options.credentials, 'omit');

        return response();
    });
    assert.equal(bytes.length, 3);
    assert.equal((await fetchMetaMediaTrack(`${cdn}original.mp4`, async () => response({status: 206, headers: new Headers({'content-range': 'bytes 0-2/3'})}))).length, 3);
    await assert.rejects(fetchMetaMediaTrack(`${cdn}original.mp4`, async () => response({status: 206, headers: new Headers({'content-range': 'bytes 0-1/3'})})), /complete MP4/);
    await assert.rejects(fetchMetaMediaTrack(`${cdn}original.mp4`, async () => response({url: 'https://example.org/other.mp4'})), /outside the media CDN/);
    await assert.rejects(fetchMetaMediaTrack(`${cdn}original.mp4`, async () => response({status: 429, ok: false})), error => error.retryable === false);
});

test('Facebook falls back after DASH failure, verifies completion, and rejects invalid senders and URLs', async (context) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'chrome');
    const attempts = [];
    let open = false;
    const api = {
        runtime: {id: 'test', getURL: path => `chrome-extension://test/${path}`, getContexts: async () => open ? [{}] : [], sendMessage: async (message) => {
            attempts.push(message.candidate.url);

            return {ok: false, error: 'Unavailable track'};
        }},
        offscreen: {createDocument: async () => {
            open = true;
        }, closeDocument: async () => {
            open = false;
        }},
        downloads: {download: async (options) => {
            attempts.push(options.url);

            return 1;
        }, search: async () => [{state: 'complete', fileSize: 2000, mime: 'video/mp4'}], onChanged: {addListener() {}, removeListener() {}}},
    };
    Object.defineProperty(globalThis, 'chrome', {configurable: true, value: api});
    context.after(() => {
        if (original) Object.defineProperty(globalThis, 'chrome', original);
        else Reflect.deleteProperty(globalThis, 'chrome');
    });
    const media = selectFacebookMedia(collectFacebookMedia(story()), {id, key: 'poster', type: 'video'});
    const sender = {frameId: 0, url: 'https://www.facebook.com/'};
    const result = await downloadFacebookMedia(media, sender);
    assert.equal(result.ok, true);
    assert.equal(result.width, 720);
    assert.match(attempts[0], /best\.mp4/);
    assert.equal(attempts.at(-1), `${cdn}hd.mp4`);
    assert.equal(open, false);
    await assert.rejects(downloadFacebookMedia(media, {...sender, frameId: 1}), /start from Facebook/);
    await assert.rejects(downloadFacebookMedia({...media, filename: '../unsafe.mp4'}, sender), /filename/);
    await assert.rejects(downloadFacebookMedia({...media, candidates: [{...media.candidates[0], url: 'https://example.org/file.mp4'}]}, sender), /variants/);
});
