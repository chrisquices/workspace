import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createUpload } from 'workspace-packages/ui-engines/upload';
import { createFixture, createHost, file, flush } from './helpers.ts';
test('admits distinct native sources without uploading and owns independent public snapshots', function (t) {
    const { engine, changes, requests } = createFixture(t);
    const source = file('same.txt', 12);
    let reads = 0;
    const first = engine.add({ get file() { reads++; return source; }, get name() { reads++; return 'override'; } });
    const second = engine.add({ file: source });
    const empty = engine.add({ file: new Blob() });
    assert.equal(reads, 2);
    assert.notEqual(first, second);
    assert.equal(engine.getUpload(first).name, 'override');
    assert.equal(engine.getUpload(second).name, 'same.txt');
    assert.equal(engine.getUpload(empty).name, 'blob');
    assert.deepEqual(engine.getState().progress, { totalBytes: 24, estimatedSentBytes: 0, ratio: 0 });
    assert.deepEqual(requests, []);
    assert.equal(changes.length, 4);
    const snapshot = engine.getUpload(first);
    assert.equal('file' in snapshot, false);
    snapshot.progress.ratio = 1;
    snapshot.name = 'changed';
    changes[1].uploads[0].progress.sentBytes = 100;
    assert.equal(engine.getUpload(first).name, 'override');
    assert.equal(engine.getUpload(first).progress.sentBytes, 0);
    assert.equal(engine.getUpload(first).progress.ratio, 0);
});
test('rejects invalid configuration and input before admission', function (t) {
    const host = createHost();
    for (const config of [
        { request: null }, { request: { url: 'file:///tmp/private' } }, { request: { url: '/x', extra: true } },
        { request: { url: '/x', headers: { 'Content-Type': 'application/json' } } },
        { request: { url: '/x', headers: { Authorization: 'a', authorization: 'b' } } },
        { request: { url: '/x', fields: { file: 'collision' } } }, { request: { url: '/x', body: 'raw', fields: {} } },
        { request: { url: '/x', method: 'GET' } }, { request: { url: '/x', withCredentials: 'yes' } },
        { request: { url: '/x', headers: { 'bad\nname': 'x' } } },
        { request: { url: '/x' }, concurrency: 0 }, { request: { url: '/x' }, autoStart: 1 },
        { request: { url: '/x' }, timeoutMs: 2147483648 }, { request: { url: '/x' }, stallTimeoutMs: -1 },
        { request: { url: '/x' }, retryDelaysMs: Array(1) }, { request: { url: '/x' }, retryDelaysMs: [0.5] },
        { request: { url: '/x' }, onChange: true }, { request: { url: '/x' }, onSuccess: null }, { request: { url: '/x' }, onError: false },
    ])
        assert.throws(() => createUpload({ element: host.element, config }), TypeError);
    const { engine } = createFixture(t);
    for (const input of [null, [], {}, { file: { size: 5, type: 'text/plain' } }, { file: file(), name: '' }, { file: file(), extra: true }]) {
        assert.throws(() => engine.add(input), TypeError);
    }
    for (const id of ['', 7, null]) {
        assert.throws(() => engine.getUpload(id), TypeError);
        assert.throws(() => engine.remove(id), TypeError);
        assert.throws(() => engine.start(id), TypeError);
        assert.throws(() => engine.retry(id), TypeError);
        assert.throws(() => engine.cancel(id), TypeError);
    }
    assert.deepEqual(engine.getState().uploads, []);
});
test('isolates callbacks and notifies only changed state, including nested changes', async function (t) {
    const logged = t.mock.method(console, 'error', () => { });
    const { engine, changes, requests } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        } });
    const received = [];
    function mutating(state) { state.uploads[0].progress.ratio = 0.99; throw new Error('consumer'); }
    const unsubscribe = engine.subscribe(mutating);
    assert.equal(engine.subscribe(mutating), unsubscribe);
    engine.subscribe(state => received.push(state));
    const id = engine.add({ file: file() });
    await flush();
    const count = changes.length;
    requests[0].progress(4, 8, true);
    requests[0].progress(4, 8, true);
    assert.equal(changes.length, count + 1);
    assert.equal(received.at(-1).uploads[0].progress.ratio, 0.5);
    assert.equal(engine.getUpload(id).progress.ratio, 0.5);
    assert.ok(logged.mock.callCount() > 0);
    unsubscribe();
    unsubscribe();
    const later = [];
    engine.subscribe(state => { if (state.uploads[0]?.status === 'awaiting-response')
        engine.cancel(id); });
    engine.subscribe(state => later.push(state.uploads[0].status));
    requests[0].bodyComplete();
    assert.deepEqual(later, ['cancelled']);
});
test('captures policy for a cycle, retains resolver identity, and uses live callbacks and capacity', async function (t) {
    const request = { url: 'old', headers: { Authorization: 'old' }, fields: { folder: 'old' } };
    const delays = [20];
    const { engine, requests, clock, successes } = createFixture(t, { request, queue: {
            concurrency: 1
        }, retry: {
            delaysMs: delays
        }, timeouts: {
            requestMs: 80, stallMs: 70
        } });
    request.headers.Authorization = 'caller mutation';
    request.fields.folder = 'caller mutation';
    delays[0] = 999;
    const first = engine.add({ file: file('one') });
    const second = engine.add({ file: file('two') });
    engine.start();
    engine.config.request.headers.Authorization = 'new';
    engine.config.request.url = 'new';
    engine.config.retry.delaysMs = [];
    engine.config.timeouts.requestMs = 500;
    engine.config.timeouts.stallMs = 600;
    await flush();
    assert.equal(requests[0].url, 'https://example.test/app/old');
    assert.equal(requests[0].headers.Authorization, 'old');
    assert.equal(requests[0].timeout, 80);
    assert.equal(requests[0].body.get('folder'), 'old');
    requests[0].emit('error');
    engine.config.queue.concurrency = 2;
    await flush();
    assert.equal(requests[1].headers.Authorization, 'old');
    clock.advance(20);
    await flush();
    assert.equal(requests[2].timeout, 80);
    assert.equal(requests[2].headers.Authorization, 'old');
    const delivered = [];
    engine.config.events.onSuccess = result => delivered.push(result);
    requests[2].respond(204);
    assert.equal(successes.length, 0);
    assert.equal(delivered[0].upload.id, first);
    assert.equal(engine.cancel(second), 1);
    engine.retry(second);
    await flush();
    assert.equal(requests[3].headers.Authorization, 'new');
    assert.equal(requests[3].url, 'https://example.test/app/new');
    assert.equal(requests[3].timeout, 500);
});
test('invalid reactive updates preserve state and autoStart affects future additions only', async function (t) {
    const { engine, requests } = createFixture(t);
    const ready = engine.add({ file: file() });
    assert.throws(() => { engine.config.request = { url: '/x', body: 'raw', fieldName: 'x' }; }, TypeError);
    assert.throws(() => { engine.config.queue.concurrency = -1; }, TypeError);
    assert.throws(() => { engine.config.retry.delaysMs = [undefined]; }, TypeError);
    assert.equal(engine.config.queue.concurrency, 3);
    engine.config.queue.autoStart.enabled = true;
    const queued = engine.add({ file: file() });
    await flush();
    assert.equal(engine.getUpload(ready).status, 'ready');
    assert.equal(engine.getUpload(queued).status, 'uploading');
    assert.equal(requests.length, 1);
});
test('captures retry array indices once and ignores caller array methods and iterators', async function (t) {
    let reads = 0;
    const delays = [10];
    Object.defineProperty(delays, 0, { get() { return ++reads === 1 ? 10 : -1; } });
    delays.findIndex = () => -1;
    delays[Symbol.iterator] = function* () { yield -1; };
    const { engine, requests, clock } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, retry: {
            delaysMs: delays
        } });
    const id = engine.add({ file: file() });
    await flush();
    requests[0].emit('error');
    assert.equal(reads, 1);
    assert.equal(engine.getUpload(id).retryAt, clock.wall() + 10);
    clock.advance(10);
    await flush();
    assert.equal(requests.length, 2);
});
