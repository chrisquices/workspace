import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixture, file, flush } from './helpers.ts';
test('automatic retries are opt-in, bounded and rejoin the FIFO tail with reset progress', async function (t) {
    const { engine, requests, clock, errors } = createFixture(t, { queue: {
            concurrency: 1
        }, retry: {
            delaysMs: [10]
        } });
    const first = engine.add({ file: file('first') });
    const second = engine.add({ file: file('second') });
    engine.start();
    await flush();
    requests[0].progress(4, 8, true);
    requests[0].respond(503, 'busy');
    assert.equal(engine.getUpload(first).status, 'retry-wait');
    assert.equal(engine.getState().active, 0);
    assert.equal(engine.getState().retrying, 1);
    assert.deepEqual(errors, []);
    await flush();
    clock.advance(10);
    await flush();
    assert.equal(requests.length, 2);
    assert.equal(engine.getUpload(second).status, 'uploading');
    requests[1].respond();
    await flush();
    assert.equal(requests.length, 3);
    assert.deepEqual(engine.getUpload(first).progress, { sentBytes: 0, totalBytes: null, ratio: 0 });
    assert.equal(engine.getUpload(first).attempt, 2);
    requests[2].respond(503, 'still busy');
    assert.equal(engine.getUpload(first).status, 'failed');
    assert.equal(engine.getUpload(first).retryAt, null);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].metadata.response.body, 'still busy');
    assert.deepEqual(clock.pending(), []);
});
for (const status of [0, 408, 429, 500, 599]) {
    test(`HTTP status ${status} permits replay only within the configured budget`, async function (t) {
        const { engine, requests, clock } = createFixture(t, { queue: {
                autoStart: {
                    enabled: true
                }
            }, retry: {
                delaysMs: [0]
            } });
        const id = engine.add({ file: file() });
        await flush();
        requests[0].respond(status);
        assert.equal(engine.getUpload(id).status, 'retry-wait');
        clock.advance(0);
        await flush();
        assert.equal(requests.length, 2);
    });
}
for (const status of [301, 400, 401, 403, 404, 409, 422, 600]) {
    test(`HTTP status ${status} is terminal without automatic replay`, async function (t) {
        const { engine, requests, clock, errors } = createFixture(t, { queue: {
                autoStart: {
                    enabled: true
                }
            }, retry: {
                delaysMs: [0]
            } });
        const id = engine.add({ file: file() });
        await flush();
        requests[0].respond(status, 'rejected');
        assert.equal(engine.getUpload(id).status, 'failed');
        assert.equal(errors[0].metadata.kind, 'http');
        assert.equal(engine.getUpload(id).response, null);
        assert.deepEqual(clock.pending(), []);
    });
}
test('network failure without a retry policy is final and manual retry captures a fresh cycle', async function (t) {
    const { engine, requests, clock, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        } });
    const id = engine.add({ file: file() });
    await flush();
    requests[0].emit('error');
    assert.equal(engine.getUpload(id).status, 'failed');
    assert.equal(errors[0].id, 'upload-network-failed');
    assert.deepEqual(clock.pending(), []);
    engine.config.request = { url: '/manual', body: 'raw' };
    assert.equal(engine.retry(id), 1);
    await flush();
    assert.equal(requests[1].url, 'https://example.test/manual');
    assert.equal(engine.getUpload(id).attempt, 1);
});
for (const format of ['seconds', 'imf', 'rfc850', 'asctime']) {
    test(`Retry-After ${format} delays respect server time and UTC while retry accounting stays monotonic`, async function (t) {
        const { engine, requests, clock } = createFixture(t, { queue: {
                autoStart: {
                    enabled: true
                }
            }, retry: {
                delaysMs: [100]
            } });
        const id = engine.add({ file: file() });
        await flush();
        const date = new Date(clock.wall() + 2000);
        const imf = date.toUTCString();
        const dayNames = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
        const [, day, month, year, time] = imf.split(' ');
        const values = {
            seconds: '2', imf,
            rfc850: `${dayNames[imf.slice(0, 3)]}, ${day}-${month}-${year.slice(2)} ${time} GMT`,
            asctime: `${imf.slice(0, 3)} ${month} ${day.startsWith('0') ? ' ' + day[1] : day} ${time} ${year}`,
        };
        requests[0].respond(429, '', `Retry-After: ${values[format]}\r\n`);
        assert.equal(engine.getUpload(id).retryAt, clock.wall() + 2000);
        clock.jumpWall(500000);
        clock.advance(1999);
        await flush();
        assert.equal(requests.length, 1);
        clock.advance(1);
        await flush();
        assert.equal(requests.length, 2);
    });
}
for (const value of ['2147484', '99999999999999999999999999999']) {
    test(`oversized Retry-After ${value} stops replay instead of overflowing the timer`, async function (t) {
        const { engine, requests, clock, errors } = createFixture(t, { queue: {
                autoStart: {
                    enabled: true
                }
            }, retry: {
                delaysMs: [0]
            } });
        const id = engine.add({ file: file() });
        await flush();
        requests[0].respond(503, '', `Retry-After: ${value}\r\n`);
        assert.equal(engine.getUpload(id).status, 'failed');
        assert.equal(errors.length, 1);
        assert.deepEqual(clock.pending(), []);
    });
}
for (const value of ['invalid', '-1', '1.5', 'Wed, 31 Feb 2027 10:00:00 GMT']) {
    test(`invalid Retry-After ${value} keeps the captured policy delay`, async function (t) {
        const { engine, requests, clock } = createFixture(t, { queue: {
                autoStart: {
                    enabled: true
                }
            }, retry: {
                delaysMs: [30]
            } });
        const id = engine.add({ file: file() });
        await flush();
        requests[0].respond(503, '', `Retry-After: ${value}\r\n`);
        assert.equal(engine.getUpload(id).retryAt, clock.wall() + 30);
    });
}
test('upload stalls include no-first-progress and reset only when bytes advance', async function (t) {
    const { engine, requests, clock, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, timeouts: {
            stallMs: 20
        } });
    const first = engine.add({ file: file() });
    await flush();
    clock.advance(20);
    assert.equal(engine.getUpload(first).status, 'failed');
    assert.equal(errors[0].id, 'upload-stalled');
    engine.retry(first);
    await flush();
    clock.advance(10);
    requests[1].progress(2, 8, true);
    const oldTimer = clock.pending()[0].id;
    clock.advance(10);
    requests[1].progress(2, 8, true);
    clock.advance(9);
    assert.equal(engine.getUpload(first).status, 'uploading');
    requests[1].progress(3, 8, true);
    clock.fire(oldTimer);
    assert.equal(engine.getUpload(first).status, 'uploading');
    clock.advance(20);
    assert.equal(engine.getUpload(first).status, 'failed');
});
test('body completion stops stall timing but the native response deadline continues', async function (t) {
    const { engine, requests, clock, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, timeouts: {
            requestMs: 100, stallMs: 20
        } });
    const id = engine.add({ file: file() });
    await flush();
    clock.advance(10);
    requests[0].bodyComplete();
    clock.advance(89);
    assert.equal(engine.getUpload(id).status, 'awaiting-response');
    clock.advance(1);
    assert.equal(engine.getUpload(id).status, 'failed');
    assert.equal(errors[0].id, 'upload-timeout');
    assert.equal(engine.getUpload(id).progress.ratio, 1);
});
test('cancelled retry timers cannot revive records or steal manual retry positions', async function (t) {
    const { engine, requests, clock } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            },
            concurrency: 1
        }, retry: {
            delaysMs: [100]
        } });
    const id = engine.add({ file: file() });
    await flush();
    requests[0].emit('error');
    const timer = clock.pending()[0].id;
    engine.cancel(id);
    engine.retry(id);
    await flush();
    clock.fire(timer);
    assert.equal(engine.getUpload(id).status, 'uploading');
    assert.equal(engine.getUpload(id).attempt, 1);
    assert.equal(engine.getState().queued, 0);
});
test('host loss from a resolver abort callback terminates retry-wait without accessing successor timers', async function (t) {
    let reads = 0;
    const { engine, requests, window, errors, clock } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, retry: {
            delaysMs: [10]
        }, request: context => {
            context.signal.addEventListener('abort', () => {
                window.document = {};
                Object.defineProperty(window, 'performance', { get() { reads++; throw new Error('Successor performance accessed'); } });
            });
            return { url: '/upload' };
        } });
    const id = engine.add({ file: file() });
    await flush();
    requests[0].respond(503);
    assert.equal(engine.getUpload(id).status, 'failed');
    assert.equal(engine.getUpload(id).retryAt, null);
    assert.equal(errors[0].id, 'upload-unavailable');
    assert.equal(engine.getState().retrying, 0);
    assert.deepEqual(clock.pending(), []);
    assert.equal(reads, 0);
});
test('retry timer setup errors become terminal unavailable failures', async function (t) {
    const { engine, requests, window, errors } = createFixture(t, { queue: {
            autoStart: {
                enabled: true
            }
        }, retry: {
            delaysMs: [10]
        } });
    const id = engine.add({ file: file() });
    await flush();
    window.setTimeout = () => { throw new Error('Timer unavailable'); };
    requests[0].emit('error');
    assert.equal(engine.getUpload(id).status, 'failed');
    assert.equal(engine.getUpload(id).retryAt, null);
    assert.equal(errors[0].id, 'upload-unavailable');
});
