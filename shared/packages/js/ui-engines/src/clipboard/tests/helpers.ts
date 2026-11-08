import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { createClipboard } from 'workspace-packages/ui-engines/clipboard';
import type { ClipboardConfig, ClipboardError, ClipboardState } from 'workspace-packages/ui-engines/clipboard';
export function createHost() {
    const calls: Array<{
        method: string;
        value?: unknown;
    }> = [];
    const items: NativeItem[] = [];
    class NativeItem {
        values: Record<string, string | Blob | PromiseLike<string | Blob>>;
        types: string[];
        constructor(values: Record<string, string | Blob | PromiseLike<string | Blob>>) {
            this.values = { ...values };
            this.types = Object.keys(values);
            items.push(this);
        }
    }
    const clipboard = {
        writeText(text: string) {
            assert.equal(this, clipboard);
            calls.push({ method: 'writeText', value: text });
            return Promise.resolve();
        },
        readText() {
            assert.equal(this, clipboard);
            calls.push({ method: 'readText' });
            return Promise.resolve('');
        },
        write(values: NativeItem[]) {
            assert.equal(this, clipboard);
            calls.push({ method: 'write', value: values });
            return Promise.all(values.flatMap(item => Object.values(item.values))).then(() => { });
        },
        read() {
            assert.equal(this, clipboard);
            calls.push({ method: 'read' });
            return Promise.resolve([]);
        },
    };
    const window = {
        isSecureContext: true,
        Blob,
        ClipboardItem: NativeItem,
        navigator: {
            clipboard,
            get permissions() { throw new Error('Permission preflight is forbidden'); },
        },
        document: null,
    };
    const document = { defaultView: window };
    window.document = document;
    const element = {
        nodeType: 1,
        ownerDocument: document,
        isConnected: false,
        addEventListener() { throw new Error('The anchor must stay inert'); },
        focus() { throw new Error('The anchor must stay inert'); },
    };
    return { element, document, window, clipboard, calls, items };
}
export function createFixture(t: TestContext, host = createHost(), config: ClipboardConfig = {}) {
    const changes: ClipboardState[] = [];
    const errors: ClipboardError[] = [];
    const engine = createClipboard({
        element: host.element as unknown as HTMLElement,
        config: {
            ...config,
            events: {
                onChange: state => changes.push(state),
                onError: error => errors.push(error),
                ...config.events
            }
        },
    });
    t.after(() => engine.destroy());
    return { ...host, engine, changes, errors };
}
export function createReadItem(entries: Array<[
    string,
    Blob | Promise<Blob>
]>) {
    const calls: string[] = [];
    const item = {
        types: entries.map(([type]) => type),
        getType(type: string) {
            assert.equal(this, item);
            calls.push(type);
            return Promise.resolve(entries.find(([key]) => key === type)![1]);
        },
    };
    return { item, calls };
}
