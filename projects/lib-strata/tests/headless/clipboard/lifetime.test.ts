import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test(
    "releases original options and callbacks after destruction while its handle remains reachable",
    function () {
        const child = spawnSync(process.execPath, ["--expose-gc", "--input-type=module"], {
            encoding: "utf8",
            input: `
            import {setImmediate} from 'node:timers/promises';
            import {createClipboard} from ${JSON.stringify(new URL("../index.ts", import.meta.url).href)};
            import {createHost} from ${JSON.stringify(new URL("./helpers.ts", import.meta.url).href)};

            function createDestroyedEngine() {
                function initialOnChange() {}
                function initialOnError() {}
                function replacementOnChange() {}
                function replacementOnError() {}
                const config = Object.freeze({events: {onChange: initialOnChange, onError: initialOnError}});
                const options = Object.freeze({element: createHost().element, config});
                const references = [
                    {name: 'original options', reference: new WeakRef(options)},
                    {name: 'original config', reference: new WeakRef(config)},
                    {name: 'initial onChange', reference: new WeakRef(initialOnChange)},
                    {name: 'initial onError', reference: new WeakRef(initialOnError)},
                    {name: 'replacement onChange', reference: new WeakRef(replacementOnChange)},
                    {name: 'replacement onError', reference: new WeakRef(replacementOnError)},
                ];
                const engine = createClipboard(options);
                engine.config.events.onChange = replacementOnChange;
                engine.config.events.onError = replacementOnError;
                engine.destroy();
                return {engine, references};
            }

            const {engine, references} = createDestroyedEngine();
            for (let turn = 0; turn < 8; turn++) {
                await setImmediate();
                globalThis.gc();
            }
            const retained = references.filter(({reference}) => reference.deref() !== undefined).map(({name}) => name);
            console.log(JSON.stringify({destroyed: engine.getState().destroyed, retained}));
        `,
        });

        assert.equal(child.error, undefined);
        assert.equal(child.status, 0, child.stderr);

        const result = JSON.parse(child.stdout);

        assert.equal(result.destroyed, true);
        assert.deepEqual(result.retained, []);
    },
);
