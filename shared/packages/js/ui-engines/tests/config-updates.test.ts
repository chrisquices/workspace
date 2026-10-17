import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createConfigUpdater} from 'workspace-packages/ui-engines/shared/config-updates';

function createFixture() {
    const values = {first: {x: 0, y: 0}, second: 0, immediate: 0};
    const applied = [], errors = [], cleanups = [];
    const updater = createConfigUpdater({
        validate(update) {
            if (update.value === 'invalid') throw new TypeError('invalid');
        },
        apply(update) {
            values[update.key] = update.value;
            applied.push(update.key);
        },
        getGroup(key) {return key === 'immediate' ? undefined : 'transition';},
        reportFailure(update, error) {errors.push({key: update.key, error});},
        cleanups,
    });
    return {values, updater, applied, errors, cleanups};
}

test('protected keys retain the latest value separately while unrelated updates apply immediately', function () {
    const f = createFixture();
    const release = f.updater.protect('transition');
    f.updater.apply({key: 'first', value: {x: 1, y: 2}, path: ['first']});
    f.updater.apply({key: 'second', value: 1, path: ['second']});
    f.updater.apply({key: 'second', value: 2, path: ['second']});
    f.updater.apply({key: 'immediate', value: 3, path: ['immediate']});
    assert.deepEqual(f.applied, ['immediate']);
    assert.equal(f.values.second, 0);
    assert.equal(f.updater.getPending('second').value, 2);
    release();
    assert.deepEqual(f.applied, ['immediate', 'first', 'second']);
    assert.deepEqual(f.values.first, {x: 1, y: 2});
    assert.equal(f.values.second, 2);
});

test('multiple protections require separate releases and repeated releases do nothing', function () {
    const f = createFixture();
    const first = f.updater.protect('transition');
    const second = f.updater.protect('transition');
    f.updater.apply({key: 'first', value: {x: 10, y: 20}, path: ['first']});
    assert.deepEqual(f.values.first, {x: 0, y: 0});
    first();
    first();
    assert.equal(f.applied.length, 0);
    second();
    assert.deepEqual(f.values.first, {x: 10, y: 20});
    assert.deepEqual(f.applied, ['first']);
});

test('invalid pending writes fail immediately without replacing valid pending updates', function () {
    const f = createFixture();
    const release = f.updater.protect('transition');
    f.updater.apply({key: 'second', value: 2, path: ['second']});
    assert.throws(() => f.updater.apply({key: 'second', value: 'invalid', path: ['second']}), /invalid/);
    assert.equal(f.updater.getPending('second').value, 2);
    release();
    assert.equal(f.values.second, 2);
});

test('a new protection during delivery retains the other pending updates', function () {
    let updater, releaseAgain;
    const applied = [];
    updater = createConfigUpdater({
        validate() {},
        apply(update) {
            applied.push(update.key);
            if (update.key === 'first') releaseAgain = updater.protect('transition');
        },
        getGroup() {return 'transition';},
        reportFailure() {assert.fail('unexpected failure');},
        cleanups: [],
    });
    const release = updater.protect('transition');
    updater.apply({key: 'first', value: 1, path: ['first']});
    updater.apply({key: 'second', value: 2, path: ['second']});
    release();
    assert.deepEqual(applied, ['first']);
    releaseAgain();
    assert.deepEqual(applied, ['first', 'second']);
});

test('failed deferred validation reports once and does not starve other pending updates', function () {
    let valid = true;
    const applied = [], errors = [];
    const updater = createConfigUpdater({
        validate(update) {if (!valid && update.key === 'first') throw new Error('changed constraints');},
        apply(update) {applied.push(update.key);},
        getGroup() {return 'transition';},
        reportFailure(update) {errors.push(update.key);},
        cleanups: [],
    });
    const release = updater.protect('transition');
    updater.apply({key: 'first', value: 1, path: ['first']});
    updater.apply({key: 'second', value: 2, path: ['second']});
    valid = false;
    release();
    assert.deepEqual(errors, ['first']);
    assert.deepEqual(applied, ['second']);
    assert.equal(updater.getPending('first'), undefined);
});

test('cleanup discards pending updates and retained releases cannot revive the updater', function () {
    const f = createFixture();
    const release = f.updater.protect('transition');
    f.updater.apply({key: 'second', value: 2, path: ['second']});
    for (const cleanup of f.cleanups) cleanup();
    release();
    f.updater.apply({key: 'immediate', value: 3, path: ['immediate']});
    assert.deepEqual(f.applied, []);
    assert.equal(f.updater.getPending('second'), undefined);
});
