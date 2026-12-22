import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { createClipboard } from "workspace-packages/ui-engines/clipboard";
import type { ClipboardConfig, ClipboardError, ClipboardState } from "workspace-packages/ui-engines/clipboard";

export function createHost() {
    const calls: Array<{
        method: string
        value?: unknown
    }> = [];
    const items: NativeItem[] = [];

    class NativeItem {
        values: Record<string, string | Blob | PromiseLike<string | Blob>>;
        types: string[];

        constructor(values: Record<string, string | Blob | PromiseLike<string | Blob>>) {
            this.values = {
                ...values,
            };
            this.types = Object.keys(values);

            items.push(this);
        }
    }
    const clipboard = {
        writeText(text: string) {
            assert.equal(this, clipboard);
            calls.push({
                method: "writeText",
                value: text,
            });

            return Promise.resolve();
        },

        readText() {
            assert.equal(this, clipboard);
            calls.push({
                method: "readText",
            });

            return Promise.resolve("");
        },

        write(values: NativeItem[]) {
            assert.equal(this, clipboard);
            calls.push({
                method: "write",
                value: values,
            });

            return Promise
                .all(values.flatMap(function (item) { return (Object.values(item.values)); }))
                .then(function () { });
        },

        read() {
            assert.equal(this, clipboard);
            calls.push({
                method: "read",
            });

            return Promise.resolve([]);
        },
    };
    const window = {
        isSecureContext: true,
        Blob: Blob,
        ClipboardItem: NativeItem,
        navigator: {
            clipboard: clipboard,

            get permissions() { throw new Error("Permission preflight is forbidden"); },
        },
        document: null,
    };
    const document = {
        defaultView: window,
    };

    window.document = document;
    const element = {
        nodeType: 1,
        ownerDocument: document,
        isConnected: false,

        addEventListener() { throw new Error("The anchor must stay inert"); },

        focus() { throw new Error("The anchor must stay inert"); },
    };

    return {
        element: element,
        document: document,
        window: window,
        clipboard: clipboard,
        calls: calls,
        items: items,
    };
}

export function createFixture(t: TestContext, host = createHost(), config: ClipboardConfig = {}) {
    const changes: ClipboardState[] = [];
    const errors: ClipboardError[] = [];
    const engine = createClipboard({
        element: host.element as unknown as HTMLElement,
        config: {
            ...config,
            events: {
                onChange: function (state) { return (changes.push(state)); },

                onError: function (error) { return (errors.push(error)); },

                ...config.events,
            },
        },
    });

    t.after(function () { return (engine.destroy()); });

    return {
        ...host,
        engine: engine,
        changes: changes,
        errors: errors,
    };
}

export function createReadItem(entries: Array<[
    string,
    Blob | Promise<Blob>,
]>) {
    const calls: string[] = [];
    const item = {
        types: entries.map(function ([type]) { return (type); }),

        getType(type: string) {
            assert.equal(this, item);
            calls.push(type);

            return Promise.resolve(entries.find(function ([key]) { return (key === type); })![1]);
        },
    };

    return {
        item: item,
        calls: calls,
    };
}
