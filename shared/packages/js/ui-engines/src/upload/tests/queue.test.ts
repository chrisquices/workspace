import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixture, file, flush } from './helpers.ts';
test('enforces the live concurrency bound and FIFO order across queued cancel and manual retry', async function (t) {
    const order = [];
    const { engine, requests } = createFixture(t, { queue: {
            concurrency: 1
        }, request: context => { order.push(context.name); return { url: '/upload' }; } });
    const ids = ['active', 'cancelled', 'survivor'].map(name => engine.add({ file: file(name) }));
    assert.equal(engine.start(), 3);
    assert.equal(engine.start(), 0);
    await flush();
    assert.deepEqual(order, ['active']);
    assert.equal(engine.cancel(ids[1]), 1);
    assert.equal(engine.retry(ids[1]), 1);
    assert.equal(engine.retry(ids[1]), 0);
    requests[0].respond();
    await flush();
    assert.deepEqual(order, ['active', 'survivor']);
    requests[1].respond();
    await flush();
    assert.deepEqual(order, ['active', 'survivor', 'cancelled']);
    assert.equal(engine.getState().active, 1);
    assert.equal(engine.getState().queued, 0);
});
test('increased capacity starts waiting work and decreased capacity preserves existing attempts', async function (t) {
    const { engine, requests } = createFixture(t, { queue: {
            concurrency: 1,
            autoStart: {
                enabled: true
            }
        } });
    for (let index = 0; index < 4; index++)
        engine.add({ file: file() });
    await flush();
    engine.config.queue.concurrency = 3;
    await flush();
    assert.equal(requests.length, 3);
    engine.config.queue.concurrency = 1;
    requests[0].respond();
    requests[1].respond();
    await flush();
    assert.equal(requests.length, 3);
    assert.equal(engine.getState().active, 1);
    requests[2].respond();
    await flush();
    assert.equal(requests.length, 4);
});
test('batch cancellation commits all statuses and counts before any resolver signal is aborted', async function (t) {
    const contexts = [];
    const seen = [];
    const { engine } = createFixture(t, { queue: {
            concurrency: 2
        }, request: context => { contexts.push(context); return new Promise(() => { }); } });
    const ids = [1, 2, 3].map(() => engine.add({ file: file() }));
    engine.start();
    await flush();
    for (const context of contexts)
        context.signal.addEventListener('abort', () => {
            seen.push(engine.getState());
            if (seen.length === 1)
                engine.retry(ids[2]);
        });
    assert.equal(engine.cancel(), 3);
    assert.equal(seen[0].active, 0);
    assert.equal(seen[0].queued, 0);
    assert.deepEqual(seen[0].uploads.map(upload => upload.status), ['cancelled', 'cancelled', 'cancelled']);
    assert.deepEqual(seen[1].uploads.map(upload => upload.status), ['cancelled', 'cancelled', 'queued']);
    await flush();
    assert.equal(contexts.length, 3);
    assert.equal(contexts[2].id, ids[2]);
});
test('clear removes its captured queue set before abort callbacks and preserves reentrant additions', async function (t) {
    const contexts = [];
    const seen = [];
    const { engine, requests } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            },
            concurrency: 1
        }, request: context => {
            contexts.push(context);
            context.signal.addEventListener('abort', () => {
                seen.push(engine.getState());
                if (seen.length === 1)
                    engine.add({ file: file('replacement') });
            });
            return { url: '/upload' };
        } });
    engine.add({ file: file('active') });
    engine.add({ file: file('old queued') });
    await flush();
    assert.equal(engine.clear(), 2);
    assert.deepEqual(seen[0].uploads, []);
    assert.equal(seen[0].active, 0);
    await flush();
    assert.deepEqual(contexts.map(context => context.name), ['active', 'replacement']);
    assert.equal(engine.getState().uploads.length, 1);
    assert.equal(engine.getState().active, 1);
    assert.equal(requests[0].count() + requests[0].upload.count(), 0);
});
test('remove releases a pending resolver slot and stale completions cannot dispatch or alter its replacement', async function (t) {
    const gate = Promise.withResolvers();
    const { engine, requests, errors } = createFixture(t, { queue: {
            concurrency: 1
        }, request: context => context.name === 'slow' ? gate.promise : { url: '/fast' } });
    const slow = engine.add({ file: file('slow') });
    const fast = engine.add({ file: file('fast') });
    engine.start();
    await flush();
    assert.equal(engine.getState().active, 1);
    assert.equal(engine.remove(slow), true);
    await flush();
    assert.equal(requests.length, 1);
    assert.equal(engine.getUpload(fast).status, 'uploading');
    gate.reject(new Error('private resolver error'));
    await flush();
    assert.equal(requests.length, 1);
    assert.deepEqual(errors, []);
    assert.equal(engine.getUpload(slow), null);
});
test('reentrant start during policy capture cannot enqueue an entry twice', async function (t) {
    const { engine, requests } = createFixture(t);
    const id = engine.add({ file: file() });
    const original = URL;
    let reentered = false;
    t.mock.method(globalThis, 'URL', class extends original {
        constructor(...args) {
            super(...args);
            if (!reentered) {
                reentered = true;
                assert.equal(engine.start(id), 1);
            }
        }
    });
    assert.equal(engine.start(id), 0);
    await flush();
    assert.equal(requests.length, 1);
    assert.equal(engine.getState().queued, 0);
});
