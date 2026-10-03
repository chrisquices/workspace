import assert from 'node:assert/strict';
import {test} from 'node:test';
import {collectFeedMetadata, feedDate, getFeedPost, isFeedThumbnail, parseFeedAccount, sortFeedItems, validateFeedItem} from '../resources/js/services/feed-service.js';
import {createFeedScheduler, feedStateKey, fetchFeedThumbnail} from '../resources/js/services/feed-scheduler-service.js';

const tiktok = parseFeedAccount('https://www.tiktok.com/@rynkerbelle');
const instagram = parseFeedAccount('https://www.instagram.com/instagram/');
const facebook = parseFeedAccount('https://www.facebook.com/facebook');
const preview = 'https://p16.tiktokcdn.com/cover.jpg';
const post = {id: 'tiktok:7685482278990040323', accountId: tiktok.id, site: 'tiktok', creator: 'rynkerbelle', posted_at: '2026-09-14', url: `${tiktok.url}/video/7685482278990040323`, thumbnailUrl: preview};

test('account URLs normalize by domain and reject posts, deceptive hosts, and unsupported routes', () => {
    assert.deepEqual(parseFeedAccount('tiktok.com/@Rynkerbelle?lang=en'), tiktok);
    assert.equal(parseFeedAccount('http://instagram.com/Instagram/?hl=en').id, instagram.id);
    assert.equal(parseFeedAccount('https://m.facebook.com/profile.php?id=123456789').username, '123456789');
    assert.equal(parseFeedAccount('https://facebook.com/people/Someone/123456789/').username, '123456789');

    for (const value of ['https://instagram.com/p/Example/', 'https://instagram.com/accounts/', 'https://tiktok.com.evil.test/@rynkerbelle', 'https://user:password@facebook.com/facebook', 'https://facebook.com:444/facebook', 'https://x.com/example']) assert.throws(() => parseFeedAccount(value));
});

test('tracking URLs and alternate post routes deduplicate to one post identity', () => {
    assert.equal(getFeedPost('https://instagram.com/instagram/reel/DdUYPr8Piav/?igsh=x', 'instagram').url, 'https://www.instagram.com/p/DdUYPr8Piav/');
    assert.equal(getFeedPost('/photo.php?fbid=123456789&set=abc', 'facebook').id, 'facebook:123456789');
    assert.equal(getFeedPost('/facebook/posts/pfbid123', 'facebook').url, 'https://www.facebook.com/facebook/posts/pfbid123');
    assert.equal(getFeedPost('https://evil.test/p/DdUYPr8Piav/', 'instagram'), null);
});

test('TikTok profile metadata stores covers and upload dates without playback streams', () => {
    const records = collectFeedMetadata({itemList: [{id: '7685482278990040323', createTime: 1789400000, author: {uniqueId: 'rynkerbelle'}, video: {cover: preview, playAddr: 'https://p16.tiktokcdn.com/video.mp4'}}]}, 'tiktok');
    const item = [...records.values()][0];
    assert.equal(item.thumbnailUrl, preview);
    assert.equal(item.posted_at, '2026-09-14');
    assert.ok(!JSON.stringify(item).includes('.mp4'));
});

test('Instagram carousels produce one profile preview, with the post’s own date', () => {
    const records = collectFeedMetadata({items: [{code: 'DdUYPr8Piav', taken_at: 1789400000, user: {username: 'instagram'}, image_versions2: {candidates: [{url: 'https://scontent.fbcdn.net/grid.jpg'}]}, carousel_media: [{image_versions2: {candidates: [{url: 'https://scontent.fbcdn.net/slide.jpg'}]}}]}]}, 'instagram');
    assert.equal(records.size, 1);
    assert.equal([...records.values()][0].posted_at, '2026-09-14');
});

test('Facebook photo attachments share one story link and upload date', () => {
    const data = {__typename: 'Story', permalink_url: 'https://www.facebook.com/facebook/posts/pfbid123', creation_time: 1789400000, actors: [{url: facebook.url}], attachments: [{media: {__typename: 'Photo', id: '123456789', image: {uri: 'https://scontent.fbcdn.net/photo.jpg'}}}, {media: {__typename: 'Video', id: '987654321', preferred_thumbnail: {image: {uri: 'https://scontent.fbcdn.net/video.jpg'}}, playable_url: 'https://scontent.fbcdn.net/full.mp4'}}]};
    const records = collectFeedMetadata(data, 'facebook');
    assert.equal(records.size, 1);
    assert.equal([...records.values()][0].url, data.permalink_url);
    assert.equal([...records.values()][0].keys.length, 2);
});

test('Facebook profile pictures and comment images never become feed posts', () => {
    const image = {__typename: 'Photo', id: '123456789', creation_time: 1789400000, image: {uri: 'https://scontent.fbcdn.net/avatar.jpg'}};
    assert.equal(collectFeedMetadata(image, 'facebook').size, 0);
    assert.equal(collectFeedMetadata({__typename: 'Story', permalink_url: 'https://www.facebook.com/facebook/posts/pfbid123', creation_time: 1789400000, feedback: {comments: [image]}}, 'facebook').size, 0);
});

test('post dates are retained even when the thumbnail comes only from the rendered grid', () => {
    const records = collectFeedMetadata({code: 'DdUYPr8Piav', taken_at: 1789400000}, 'instagram');
    assert.equal(records.get('instagram:DdUYPr8Piav').posted_at, '2026-09-14');
});

test('unknown dates remain unknown and previews cannot cross allowed media domains', () => {
    assert.equal(feedDate(undefined), null);
    assert.equal(feedDate('not a date'), null);
    assert.equal(feedDate('2026-09-14'), '2026-09-14');
    assert.equal(isFeedThumbnail('https://fbcdn.net.evil.test/photo.jpg', 'instagram'), false);
    assert.equal(isFeedThumbnail('https://scontent.fbcdn.net/full.mp4', 'facebook'), false);
    assert.equal(validateFeedItem({...post, url: post.url.replace('rynkerbelle', 'different')}, tiktok), null);
    assert.equal(sortFeedItems([{id: 'a', posted_at: null, savedAt: 5}, {id: 'b', posted_at: '2026-09-14', savedAt: 1}])[0].id, 'b');
});

test('thumbnail fetching rejects videos, external redirects, rate limits, and oversized bodies', async () => {
    const request = async () => new Response(new Uint8Array([1, 2, 3]), {headers: {'content-type': 'image/jpeg'}});
    assert.equal((await fetchFeedThumbnail(post, {request})).size, 3);
    await assert.rejects(fetchFeedThumbnail(post, {request: async () => new Response('video', {headers: {'content-type': 'video/mp4'}})}), /not a thumbnail/);
    await assert.rejects(fetchFeedThumbnail(post, {request: async () => new Response('', {status: 429})}), /Rate limited/);
    await assert.rejects(fetchFeedThumbnail(post, {request: async () => {
        const response = await request();
        Object.defineProperty(response, 'url', {value: 'https://evil.test/image.jpg'});

        return response;
    }}), /unavailable/);
    await assert.rejects(fetchFeedThumbnail(post, {request: async () => new Response(new Uint8Array(10 * 1024 * 1024 + 1), {headers: {'content-type': 'image/jpeg'}})}), /large/);
});

function fixture({page = {items: [post], ready: true}, accounts = [tiktok], onWait = () => {}} = {}) {
    let clock = 100000;
    let nextId = 0;
    const values = {};
    const session = {};
    const alarms = new Map();
    const tabs = new Map();
    const windows = new Map();
    const openedWindows = [];
    const created = [];
    const saved = [];
    const followed = new Map(accounts.map(account => [account.id, {...account, createdAt: 1}]));
    const area = data => ({get: async key => ({[key]: structuredClone(data[key])}), set: async next => Object.assign(data, structuredClone(next)), remove: async key => {
        delete data[key];
    }});
    const api = {storage: {local: area(values), session: area(session)}, alarms: {
        get: async name => alarms.get(name),
        create: async (name, options) => alarms.set(name, {...options, scheduledTime: clock + (options.delayInMinutes || options.periodInMinutes) * 60000}),
        clear: async name => alarms.delete(name),
    }, tabs: {
        create: async options => {
            assert.equal(tabs.size, 0, 'Only one scan tab may exist');
            const tab = {id: ++nextId, ...options};
            tabs.set(tab.id, tab);
            created.push(tab);

            return tab;
        },
        get: async id => tabs.get(id),
        update: async (id, options) => Object.assign(tabs.get(id), options),
        remove: async id => {
            const tab = tabs.get(id);
            tabs.delete(id);

            if (![...tabs.values()].some(other => other.windowId === tab.windowId)) windows.delete(tab.windowId);
        },
    }, windows: {
        create: async options => {
            const id = 100 + openedWindows.length;
            const tab = await api.tabs.create({url: options.url, active: true, windowId: id});
            const window = {id, ...options, tabs: [tab]};
            windows.set(id, window);
            openedWindows.push(window);

            return window;
        },
        get: async id => windows.get(id),
    }, scripting: {executeScript: async () => [{result: page}]}};
    const store = {listFeedAccounts: async () => [...followed.values()], getFeedAccount: async id => followed.get(id), getFeedRevision: async () => 0, listSeenFeedIds: async () => new Set(saved.map(item => item.id)),
        updateFeedAccount: async (id, changes) => followed.has(id) && Object.assign(followed.get(id), changes), saveFeedItem: async item => {
            saved.push(item);

            return true;
        },
    };
    const scheduler = createFeedScheduler({api, store, now: () => clock, random: () => 0, wait: async ms => {
        clock += ms;
        await onWait({tabs, windows});
    }, thumbnail: async () => new Blob(['image'], {type: 'image/jpeg'})});

    return {scheduler, api, values, alarms, created, tabs, windows, openedWindows, saved, followed, time: () => clock, tick: async () => {
        clock += 60000;
        await scheduler.advance();
    }};
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('the daily alarm survives initialization without being reset each worker wake', async () => {
    const f = fixture();
    await f.scheduler.initialize();
    const alarm = f.alarms.get('blackbox:feed-daily');
    assert.equal(alarm.periodInMinutes, 1440);
    await f.scheduler.initialize();
    assert.equal(f.alarms.get('blackbox:feed-daily'), alarm);
});

test('TikTok gets a selected tab in an unfocused window, saves previews, and deduplicates later checks', async () => {
    const f = fixture();
    await f.scheduler.start();
    await settle();
    assert.equal(f.created[0].active, true);
    assert.equal(f.openedWindows[0].focused, false);
    assert.equal(f.created[0].muted, true);
    assert.equal(f.tabs.size, 0);
    assert.equal(f.windows.size, 0);
    assert.equal(f.saved.length, 1);
    await f.tick();
    assert.equal(f.values[feedStateKey].running, false);
    await f.scheduler.start();
    await settle();
    assert.equal(f.saved.length, 1);
});

test('Instagram and Facebook keep using inactive tabs without opening windows', async () => {
    const f = fixture({page: {blocked: true, items: []}, accounts: [instagram, facebook]});
    await f.scheduler.start();
    await settle();
    await f.tick();
    assert.equal(f.created.length, 2);
    assert.ok(f.created.every(tab => tab.active === false));
    assert.equal(f.openedWindows.length, 0);
});

test('focusing the TikTok scan window hands it to the user without scrolling or closing it', async () => {
    const f = fixture({onWait: ({windows}) => {
        for (const window of windows.values()) window.focused = true;
    }});
    f.api.scripting.executeScript = async () => assert.fail('A user-owned window must not be scanned');
    await f.scheduler.start();
    await settle();
    assert.equal(f.tabs.size, 1);
    assert.equal(f.created[0].autoDiscardable, true);
    assert.equal(f.saved.length, 0);
    assert.match(f.followed.get(tiktok.id).status, /started using/);
});

test('moving the TikTok scan tab to another window also preserves it', async () => {
    const f = fixture({onWait: ({tabs}) => {
        for (const tab of tabs.values()) Object.assign(tab, {windowId: 999, active: false});
    }});
    await f.scheduler.start();
    await settle();
    assert.equal(f.tabs.size, 1);
    assert.equal(f.created[0].autoDiscardable, true);
    assert.equal(f.saved.length, 0);
});

test('Stop closes the unfocused TikTok window even though its tab is selected', async () => {
    let stopped = false;
    const f = fixture({onWait: async () => {
        if (stopped) return;

        stopped = true;
        await f.scheduler.stop();
    }});
    await f.scheduler.start();
    await settle();
    assert.equal(f.tabs.size, 0);
    assert.equal(f.windows.size, 0);
    assert.equal(f.saved.length, 0);
    assert.equal(f.values[feedStateKey].running, false);
});

test('a scan setup failure cleans up its unfocused TikTok window', async () => {
    const f = fixture();
    f.api.tabs.update = async () => {
        throw new Error('Tab unavailable');
    };
    await f.scheduler.start();
    await settle();
    assert.equal(f.tabs.size, 0);
    assert.equal(f.windows.size, 0);
    assert.match(f.followed.get(tiktok.id).status, /Tab unavailable/);
});

test('an unloaded account stops at 60 seconds and leaves the next account queued', async () => {
    // A page without a ready collector never supplies previews.
    const unloaded = fixture({page: {}, accounts: [tiktok, instagram]});
    await unloaded.scheduler.start();
    await settle();
    assert.equal(unloaded.created.length, 1);
    assert.equal(unloaded.time(), 160000);
    assert.equal(unloaded.tabs.size, 0);
    assert.equal(unloaded.values[feedStateKey].queue.length, 1);
    assert.match([...unloaded.followed.values()].find(account => account.lastCheckedAt)?.status, /60 seconds/);
});

test('blocked profiles are skipped without retries or opening individual posts', async () => {
    const f = fixture({page: {blocked: true, items: []}, accounts: [tiktok, instagram]});
    await f.scheduler.start();
    await settle();
    assert.equal(f.created.length, 1);
    assert.equal(f.saved.length, 0);
    await f.tick();
    assert.equal(f.created.length, 2);
    assert.ok(f.created.every(tab => [tiktok.url, instagram.url].includes(tab.url)));
});

test('removing a queued account prevents visiting it and stopping clears pending work', async () => {
    const f = fixture({accounts: [tiktok, instagram]});
    await f.scheduler.start();
    await settle();
    const next = f.values[feedStateKey].queue[0];
    f.followed.delete(next);
    await f.tick();
    assert.equal(f.created.length, 1);
    await f.scheduler.stop();
    assert.equal(f.values[feedStateKey].running, false);
    assert.deepEqual(f.values[feedStateKey].pending, []);
    assert.equal(f.alarms.has('blackbox:feed-step'), false);
});
