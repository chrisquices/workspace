import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixture, createHost, file, flush } from './helpers.ts';
test('builds one multipart file with explicit fields and accepts arbitrary 2xx text and empty 204 responses', async function (t) {
    const { engine, requests, successes, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, request: {
            url: '../save', fieldName: 'attachment', fields: { folder: 'reports' }, headers: { 'X-Token': 'token', Cookie: 'browser decides' }, withCredentials: true,
        } });
    const id = engine.add({ file: file('original.txt'), name: 'report.txt' });
    await flush();
    const xhr = requests[0];
    assert.equal(xhr.url, 'https://example.test/save');
    assert.equal(xhr.method, 'POST');
    assert.equal(xhr.async, true);
    assert.equal(xhr.withCredentials, true);
    assert.equal(xhr.responseType, 'text');
    assert.deepEqual(xhr.headers, { 'X-Token': 'token', Cookie: 'browser decides' });
    assert.deepEqual([...xhr.body.keys()], ['folder', 'attachment']);
    assert.equal(xhr.body.get('attachment').name, 'report.txt');
    xhr.progress(100, 100, true);
    assert.equal(engine.getUpload(id).status, 'uploading');
    xhr.bodyComplete();
    assert.equal(engine.getUpload(id).status, 'awaiting-response');
    assert.deepEqual(successes, []);
    xhr.respond(201, '<accepted/>', 'X-Receipt: one\r\nX-Receipt: two\r\n__proto__: safe\r\n');
    assert.equal(engine.getUpload(id).status, 'succeeded');
    assert.deepEqual(successes[0].response, { status: 201, body: '<accepted/>', headers: { 'x-receipt': 'one, two', ['__proto__']: 'safe' } });
    successes[0].response.headers['x-receipt'] = 'changed';
    successes[0].upload.response.body = 'changed';
    assert.equal(engine.getUpload(id).response.body, '<accepted/>');
    assert.equal(engine.getUpload(id).response.headers['x-receipt'], 'one, two');
    assert.equal(xhr.count() + xhr.upload.count(), 0);
    xhr.emitStale('error');
    xhr.upload.emitStale('progress', { loaded: 0, total: 0, lengthComputable: false });
    assert.equal(successes.length, 1);
    assert.deepEqual(errors, []);
    const empty = engine.add({ file: new Blob() });
    await flush();
    requests[1].respond(204);
    assert.equal(engine.getUpload(empty).response.body, '');
});
test('raw bodies preserve Blob identity and never access FormData', async function (t) {
    const host = createHost();
    Object.defineProperty(host.window, 'FormData', { get() { throw new Error('Raw upload accessed FormData'); } });
    const { engine, requests } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, request: { url: '/raw', body: 'raw', headers: { 'Content-Type': 'text/plain' } } }, host);
    const source = file();
    engine.add({ file: source });
    await flush();
    assert.equal(requests[0].method, 'PUT');
    assert.equal(requests[0].body, source);
    assert.equal(requests[0].headers['Content-Type'], 'text/plain');
});
test('weights aggregate estimates by source size and preserves indeterminate and terminal transfer progress', async function (t) {
    const { engine, requests } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        } });
    const small = engine.add({ file: file('small', 10) });
    const big = engine.add({ file: file('big', 90) });
    await flush();
    requests[0].progress(100, 100, true);
    requests[1].progress(40, 80, true);
    assert.deepEqual(engine.getState().progress, { totalBytes: 100, estimatedSentBytes: 55, ratio: 0.55 });
    requests[1].progress(45);
    assert.deepEqual(engine.getState().progress, { totalBytes: 100, estimatedSentBytes: null, ratio: null });
    engine.cancel(big);
    assert.equal(engine.getState().progress.estimatedSentBytes, null);
    requests[0].respond();
    engine.remove(big);
    assert.deepEqual(engine.getState().progress, { totalBytes: 10, estimatedSentBytes: 10, ratio: 1 });
    engine.remove(small);
    assert.deepEqual(engine.getState().progress, { totalBytes: 0, estimatedSentBytes: 0, ratio: null });
    const zero = engine.add({ file: new Blob() });
    await flush();
    requests[2].progress(2);
    assert.deepEqual(engine.getState().progress, { totalBytes: 0, estimatedSentBytes: 0, ratio: 0 });
    requests[2].bodyComplete();
    assert.deepEqual(engine.getUpload(zero).progress, { sentBytes: 2, totalBytes: null, ratio: 1 });
    requests[2].respond();
    assert.deepEqual(engine.getState().progress, { totalBytes: 0, estimatedSentBytes: 0, ratio: 1 });
});
test('ignores malformed progress and clamps computable ratios without inventing missing counts', async function (t) {
    const { engine, requests, changes } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        } });
    const id = engine.add({ file: file() });
    await flush();
    const count = changes.length;
    requests[0].progress(NaN, 5, true);
    requests[0].progress(-1, 5, true);
    requests[0].progress(1, Infinity, true);
    assert.equal(changes.length, count);
    requests[0].progress(15, 10, true);
    assert.equal(engine.getUpload(id).progress.ratio, 1);
});
test('success is committed before signal abort and callback exceptions cannot retransmit it', async function (t) {
    t.mock.method(console, 'error', () => { });
    const seen = [];
    const { engine, requests, clock, errors, successes } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, retry: {
            delaysMs: [0]
        }, request: context => {
            context.signal.addEventListener('abort', () => {
                seen.push(engine.getState());
                assert.equal(engine.cancel(context.id), 0);
                engine.clear();
            });
            return { url: '/upload' };
        } });
    const id = engine.add({ file: file() });
    await flush();
    engine.config.events.onSuccess = result => { successes.push(result); throw new Error('callback'); };
    requests[0].respond(201, 'accepted');
    assert.equal(seen[0].uploads[0].status, 'succeeded');
    assert.equal(seen[0].active, 0);
    assert.equal(successes[0].upload.id, id);
    assert.deepEqual(errors, []);
    clock.advance(1000);
    await flush();
    assert.equal(requests.length, 1);
    assert.deepEqual(engine.getState().uploads, []);
});
test('resolvers run once per attempt with fresh signals and captured identity on automatic retries', async function (t) {
    const contexts = [];
    const next = [];
    const resolver = context => { contexts.push(context); return { url: `/attempt/${context.attempt}` }; };
    const { engine, requests, clock } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, request: resolver, retry: {
            delaysMs: [5]
        } });
    const source = file();
    const id = engine.add({ file: source });
    await flush();
    engine.config.request = context => { next.push(context); return { url: '/replacement' }; };
    requests[0].emit('error');
    clock.advance(5);
    await flush();
    assert.equal(contexts.length, 2);
    assert.equal(contexts[0].file, source);
    assert.notEqual(contexts[0].signal, contexts[1].signal);
    assert.equal(contexts[0].signal.aborted, true);
    assert.equal(contexts[1].signal.aborted, false);
    assert.equal(contexts[1].attempt, 2);
    assert.deepEqual(next, []);
    requests[1].emit('error');
    engine.retry(id);
    await flush();
    assert.equal(next.length, 1);
    assert.equal(next[0].attempt, 1);
});
test('observes thenables once and late rejection after synchronous cancellation remains inert', async function (t) {
    let reads = 0;
    let invocations = 0;
    const gate = Promise.withResolvers();
    const { engine, requests, errors } = createFixture(t, { request: context => ({ get then() {
                reads++;
                engine.cancel(context.id);
                return (resolve, reject) => { invocations++; gate.promise.then(resolve, reject); };
            } }) });
    const id = engine.add({ file: file() });
    engine.start();
    await flush();
    gate.reject(new Error('secret'));
    await flush();
    assert.equal(reads, 1);
    assert.equal(invocations, 1);
    assert.equal(engine.getUpload(id).status, 'cancelled');
    assert.equal(engine.getState().active, 0);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
});
for (const [kind, result] of [['throw', () => { throw new Error('private'); }], ['rejection', () => Promise.reject(new Error('private'))], ['invalid descriptor', () => ({ url: '/x', headers: { Authorization: 42 } })]]) {
    test(`resolver ${kind} is final preparation failure without exposing request data`, async function (t) {
        const { engine, requests, errors, clock } = createFixture(t, { queue: {
                autoStart: {
                    enabled: true
                }
            }, request: result, retry: {
                delaysMs: [0]
            } });
        const id = engine.add({ file: file() });
        await flush();
        assert.equal(engine.getUpload(id).status, 'failed');
        assert.deepEqual(errors[0].metadata, { id, attempt: 1, kind: 'preparation', response: null });
        assert.deepEqual(requests, []);
        assert.deepEqual(clock.pending(), []);
    });
}
for (const event of ['load', 'error', 'timeout', 'progress']) {
    test(`changed host makes ${event} terminally unavailable without replay`, async function (t) {
        const { engine, requests, window, errors, clock } = createFixture(t, { queue: {
                autoStart: {
                    enabled: true
                }
            }, retry: {
                delaysMs: [0]
            } });
        const id = engine.add({ file: file() });
        await flush();
        window.document = {};
        if (event === 'load')
            requests[0].respond();
        else if (event === 'progress')
            requests[0].progress(1, 8, true);
        else
            requests[0].emit(event);
        assert.equal(engine.getUpload(id).status, 'failed');
        assert.equal(engine.getState().active, 0);
        assert.equal(errors[0].id, 'upload-unavailable');
        assert.deepEqual(clock.pending(), []);
    });
}
test('adoption during async preparation never accesses constructors in the successor document', async function (t) {
    const gate = Promise.withResolvers();
    let constructorReads = 0;
    const { engine, element, window, errors, requests } = createFixture(t, { request: () => gate.promise });
    const id = engine.add({ file: file() });
    engine.start();
    await flush();
    element.ownerDocument = {};
    Object.defineProperty(window, 'XMLHttpRequest', { get() { constructorReads++; throw new Error('Successor constructor accessed'); } });
    gate.resolve({ url: '/upload' });
    await flush();
    assert.equal(engine.getUpload(id).status, 'failed');
    assert.equal(errors[0].id, 'upload-unavailable');
    assert.deepEqual(requests, []);
    assert.equal(constructorReads, 0);
});
test('cancellation from a native constructor or open method never sends stale work', async function (t) {
    const host = createHost();
    const { engine, requests, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        } }, host);
    host.hooks.construct = () => engine.cancel();
    const first = engine.add({ file: file() });
    await flush();
    assert.equal(requests[0].sends, 0);
    assert.equal(engine.getUpload(first).status, 'cancelled');
    host.hooks.construct = undefined;
    host.hooks.open = () => engine.clear();
    engine.add({ file: file() });
    await flush();
    assert.equal(requests[1].sends, 0);
    assert.deepEqual(engine.getState().uploads, []);
    assert.deepEqual(errors, []);
});
test('stops descriptor and header capture immediately when a getter cancels its attempt', async function (t) {
    const staleReads = [];
    const { engine, requests, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, request: context => ({
            get url() { engine.cancel(context.id); return '/upload'; },
            get headers() { staleReads.push('descriptor'); return {}; },
        }) });
    const id = engine.add({ file: file() });
    await flush();
    assert.equal(engine.getUpload(id).status, 'cancelled');
    engine.config.request = context => ({ url: '/upload', headers: {
            get first() { engine.cancel(context.id); return 'value'; },
            get second() { staleReads.push('header'); return 'value'; },
        } });
    engine.retry(id);
    await flush();
    assert.equal(engine.getUpload(id).status, 'cancelled');
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    assert.deepEqual(staleReads, []);
});
