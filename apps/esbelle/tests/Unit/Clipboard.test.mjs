import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canCopyImageToClipboard, copyImageToClipboard } from '../../resources/js/lib/clipboard.ts';

function replaceGlobal(context, name, value) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    context.after(function () {
        if (original) Object.defineProperty(globalThis, name, original);
        else delete globalThis[name];
    });
}

function installClipboard(context) {
    context.mock.method(globalThis, 'fetch');
    replaceGlobal(context, 'navigator', {
        clipboard: { write: async function (items) {
 await items[0].data['image/png']; 
} },
    });
    replaceGlobal(context, 'ClipboardItem', class {
        constructor(data) {
 this.data = data; 
}
    });
}

test('rejects image copying when the clipboard API is unavailable', async function (context) {
    replaceGlobal(context, 'navigator', {});

    assert.equal(canCopyImageToClipboard(), false);
    await assert.rejects(copyImageToClipboard('/image'), /unavailable/);
});

test('writes PNG data immediately while its download is pending', async function (context) {
    installClipboard(context);
    const image = new Blob(['png'], { type: 'image/png' });
    let completeDownload;
    context.mock.method(globalThis, 'fetch', function () {
        return new Promise(function (resolve) {
 completeDownload = resolve; 
});
    });
    const write = context.mock.method(navigator.clipboard, 'write', async function (items) {
        assert.equal(await items[0].data['image/png'], image);
    });

    const copy = copyImageToClipboard('/image');
    assert.equal(write.mock.callCount(), 1);
    completeDownload({ ok: true, blob: async function () {
 return image; 
} });
    await copy;
});

test('rejects copying when the image download fails', async function (context) {
    installClipboard(context);
    context.mock.method(globalThis, 'fetch', async function () {
 return { ok: false }; 
});

    await assert.rejects(copyImageToClipboard('/image'), /download/);
});

test('converts JPEG data to PNG and releases the decoded image', async function (context) {
    installClipboard(context);
    const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });
    const png = new Blob(['png'], { type: 'image/png' });
    let closed = false;
    const image = { width: 20, height: 30, close: function () {
 closed = true; 
} };
    context.mock.method(globalThis, 'fetch', async function () {
        return { ok: true, blob: async function () {
 return jpeg; 
} };
    });
    replaceGlobal(context, 'createImageBitmap', async function () {
 return image; 
});
    replaceGlobal(context, 'document', {
        createElement: function () {
            return {
                getContext: function () {
 return { drawImage: function () {} }; 
},
                toBlob: function (callback, type) {
 assert.equal(type, 'image/png'); callback(png); 
},
            };
        },
    });
    context.mock.method(navigator.clipboard, 'write', async function (items) {
        assert.equal(await items[0].data['image/png'], png);
    });

    await copyImageToClipboard('/image');

    assert.equal(closed, true);
});
