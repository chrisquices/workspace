import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { createFixture, file, flush } from './helpers.ts';
test('destroy exposes empty state before cleanup, emits no final callbacks, and makes mutations inert', async function (t) {
    const contexts = [];
    const observations = [];
    const { engine, requests, changes, errors, successes, clock } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, request: context => {
            contexts.push(context);
            context.signal.addEventListener('abort', () => observations.push(engine.getState()));
            return { url: '/upload' };
        } });
    engine.add({ file: file() });
    engine.add({ file: file() });
    await flush();
    const count = changes.length;
    engine.destroy();
    engine.destroy();
    assert.equal(changes.length, count);
    assert.equal(observations.length, 2);
    for (const state of observations) {
        assert.deepEqual(state, {
            config: engine.getState().config,
            uploads: [], active: 0, queued: 0, retrying: 0, concurrency: 3, autoStart: true,
            progress: { totalBytes: 0, estimatedSentBytes: 0, ratio: null }, destroyed: true,
        });
    }
    assert.ok(contexts.every(context => context.signal.aborted));
    assert.ok(requests.every(xhr => xhr.count() + xhr.upload.count() === 0));
    assert.deepEqual(clock.pending(), []);
    const input = new Proxy({}, { get() { throw new Error('Inspected dead input'); }, ownKeys() { throw new Error('Inspected dead input'); } });
    assert.equal(engine.add(input), null);
    assert.equal(engine.start(input), 0);
    assert.equal(engine.retry(input), 0);
    assert.equal(engine.cancel(input), 0);
    assert.equal(engine.remove(input), false);
    assert.equal(engine.clear(), 0);
    assert.equal(engine.getUpload(input), null);
    engine.subscribe(input)();
    engine.config.events.onSuccess = () => assert.fail('Revived callback');
    assert.equal(engine.config.events.onSuccess, undefined);
    for (const xhr of requests) {
        xhr.emitStale('load');
        xhr.emitStale('error');
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(successes, []);
});
test('late resolver descriptors are ignored without invoking their getters after destruction', async function (t) {
    let reads = 0;
    const gate = Promise.withResolvers();
    const { engine, requests, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, request: () => gate.promise });
    engine.add({ file: file() });
    await flush();
    engine.destroy();
    gate.resolve({ get url() { reads++; return '/stale'; } });
    await flush();
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    assert.equal(reads, 0);
});
test('releases options, callbacks, policy and sources while destroyed handles and unresolved promises stay reachable', function () {
    const child = spawnSync(process.execPath, ['--expose-gc', '--input-type=module'], {
        encoding: 'utf8',
        input: `
            import {setImmediate} from 'node:timers/promises';
            import {createUpload} from ${JSON.stringify(new URL('../index.ts', import.meta.url).href)};
            import {createHost, file, flush} from ${JSON.stringify(new URL('./helpers.ts', import.meta.url).href)};
            const pending = Promise.withResolvers();
            async function createDestroyedEngine() {
                const host = createHost();
                function initialOnChange() {}
                function initialOnSuccess() {}
                function initialOnError() {}
                function replacementOnChange() {}
                function replacementOnSuccess() {}
                function replacementOnError() {}
                function initialRequest() { return pending.promise; }
                function replacementRequest() { return {url: '/replacement'}; }
                const source = file();
                const config = Object.freeze({request: initialRequest, events: {onChange: initialOnChange, onSuccess: initialOnSuccess, onError: initialOnError}});
                const options = Object.freeze({element: host.element, config});
                const references = Object.entries({options, config, initialOnChange, initialOnSuccess, initialOnError,
                    replacementOnChange, replacementOnSuccess, replacementOnError, initialRequest, replacementRequest, source})
                    .map(([name, value]) => ({name, reference: new WeakRef(value)}));
                const engine = createUpload(options);
                engine.add({file: source});
                engine.start();
                await flush();
                engine.config.request = replacementRequest;
                engine.config.events.onChange = replacementOnChange;
                engine.config.events.onSuccess = replacementOnSuccess;
                engine.config.events.onError = replacementOnError;
                engine.destroy();
                return {engine, references};
            }
            const {engine, references} = await createDestroyedEngine();
            for (let turn = 0; turn < 8; turn++) { await setImmediate(); globalThis.gc(); }
            const retained = references.filter(({reference}) => reference.deref() !== undefined).map(({name}) => name);
            pending.reject(new Error('late rejection'));
            await flush();
            console.log(JSON.stringify({destroyed: engine.getState().destroyed, retained}));
        `,
    });
    assert.equal(child.error, undefined);
    assert.equal(child.status, 0, child.stderr);
    assert.deepEqual(JSON.parse(child.stdout), { destroyed: true, retained: [] });
});
test('destroyed reactive mutations do not inspect replacement request containers', function (t) {
    const { engine } = createFixture(t);
    engine.destroy();
    const input = new Proxy({}, {
        get() { assert.fail('Read replacement after destruction'); },
        ownKeys() { assert.fail('Enumerated replacement after destruction'); },
        getPrototypeOf() { assert.fail('Inspected replacement after destruction'); },
    });
    engine.config.request = input;
    engine.config.retry.delaysMs = input;
    assert.equal(engine.config.request.url, '');
    assert.deepEqual([...engine.config.retry.delaysMs], []);
});
