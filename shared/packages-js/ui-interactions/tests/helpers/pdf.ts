import {createRequire} from 'node:module';
import {MessageChannel} from 'node:worker_threads';
import {createPdf} from 'workspace-packages/ui-interactions/pdf';
import {WorkerMessageHandler} from '../../src/internal/vendor/pdfjs/pdf.worker.mjs';

const require = createRequire(import.meta.url);
const {createCanvas} = require('@napi-rs/canvas');

export function createPdfBytes() {
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R >>',
        createStream('1 0 0 rg 0 0 200 300 re f BT /F1 20 Tf 0 0 0 rg 20 150 Td (First page) Tj ET'),
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Resources << /Font << /F1 9 0 R >> >> /Contents 6 0 R >>',
        createStream('0 0 1 rg 0 0 400 200 re f BT /F1 20 Tf 0 0 0 rg 20 100 Td (Second page) Tj ET'),
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 200] /Rotate 90 /Resources << >> /Contents 8 0 R >>',
        createStream('0 1 0 rg 0 0 100 200 re f'),
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
    ];
    let content = '%PDF-1.7\n';
    const offsets = [0];
    for (const [index, object] of objects.entries()) {
        offsets.push(Buffer.byteLength(content));
        content += `${index + 1} 0 obj\n${object}\nendobj\n`;
    }
    const xref = Buffer.byteLength(content);
    content += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const offset of offsets.slice(1)) content += `${String(offset).padStart(10, '0')} 00000 n \n`;
    content += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return new Uint8Array(Buffer.from(content));
}

function createStream(content: string) {
    return `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`;
}

export function createDeferred<T = unknown>() {
    let resolve: (value: T) => void;
    let reject: (error: unknown) => void;
    const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
    return {promise, resolve: resolve!, reject: reject!};
}

export function createFixture(test, config = {}, options = {}) {
    const events = [];
    const errors = [];
    const workers = [];
    const registrations = [];
    const scratchCanvases = [];
    const objectUrls = [];
    const gates = new Map();
    let resizeCallback = null;
    let disconnected = false;
    const window = createTarget();
    const document = {defaultView: window, baseURI: 'https://pdf.example.test/documents/'};
    const viewport = {ownerDocument: document, clientWidth: 600, clientHeight: 450, getBoundingClientRect: () => ({width: viewport.clientWidth, height: viewport.clientHeight})};
    const canvas = createTestCanvas();
    canvas.parentElement = viewport;
    document.createElement = function (name) {
        if (name !== 'canvas') throw new Error('Unexpected DOM element: ' + name);
        const result = createTestCanvas();
        scratchCanvases.push(result);
        return result;
    };
    window.devicePixelRatio = 1;
    window.AbortController = AbortController;
    window.Blob = Blob;
    window.URL = {
        createObjectURL(blob) {
            const url = 'blob:https://pdf.example.test/' + objectUrls.length;
            objectUrls.push({url, blob, revoked: false});
            return url;
        },
        revokeObjectURL(url) {
            const entry = objectUrls.find(entry => entry.url === url);
            if (entry) entry.revoked = true;
        }
    };
    window.fetch = (...args) => globalThis.fetch(...args);
    window.ResizeObserver = function (callback) {
        resizeCallback = callback;
        return {
            observe() { if (options.observerError) throw new Error('ResizeObserver setup failed'); },
            disconnect() { disconnected = true; }
        };
    };
    window.Worker = function (url, settings) {
        if (options.crossOriginWorker && url instanceof URL) throw new DOMException('Cross-origin worker', 'SecurityError');
        if (options.blobWorkerError && typeof url === 'string') throw new Error('Blob worker setup failed');
        if (options.workerError) throw new Error('Worker setup failed');
        const worker = createTarget();
        const {port1, port2} = new MessageChannel();
        worker.url = url;
        worker.settings = settings;
        worker.terminated = false;
        worker.messages = [];
        worker.postMessage = function (message, transfer) {
            worker.messages.push(message);
            const gate = gates.get(message.action);
            if (gate) {
                gate.requested.resolve(message);
                void gate.promise.then(() => { if (!worker.terminated) port2.postMessage(message, transfer); });
            } else {
                port2.postMessage(message, transfer);
            }
        };
        worker.terminate = function () {
            worker.terminated = true;
            port1.close();
            port2.close();
        };
        port2.on('message', data => worker.dispatchEvent(new MessageEvent('message', {data})));
        WorkerMessageHandler.initializeFromPort(port1);
        port1.start();
        port2.start();
        workers.push(worker);
        return worker;
    };

    function createTarget() {
        const target = new EventTarget();
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        target.addEventListener = function (type, listener, options) {
            registrations.push({target, type, listener, options, removed: false});
            add(type, listener, options);
        };
        target.removeEventListener = function (type, listener, options) {
            const entry = registrations.find(entry => entry.target === target && entry.type === type && entry.listener === listener && entry.options === options && !entry.removed);
            if (entry) entry.removed = true;
            remove(type, listener, options);
        };
        return target;
    }

    function createTestCanvas() {
        const result = createCanvas(300, 150);
        result.ownerDocument = document;
        result.style = {width: '100%', height: 'auto'};
        return result;
    }

    const engine = createPdf(canvas, {
        source: createPdfBytes(),
        onChange: state => events.push(state),
        onError: error => errors.push(error),
        ...config
    });
    test.after(async function () {
        // Release intentionally delayed requests before asking the real PDF.js transport to shut down.
        for (const gate of gates.values()) gate.resolve();
        await engine.destroy();
    });

    function setGate(action) {
        const gate = {...createDeferred(), requested: createDeferred()};
        gates.set(action, gate);
        return gate;
    }

    function resize(width, height) {
        viewport.clientWidth = width;
        viewport.clientHeight = height;
        resizeCallback?.();
    }

    function getPixel(x = 5, y = 5) {
        return [...canvas.getContext('2d').getImageData(x, y, 1, 1).data];
    }

    return {engine, canvas, document, window, viewport, events, errors, workers, registrations, scratchCanvases, objectUrls, setGate, resize, getPixel, getDisconnected: () => disconnected};
}

export function collectState(engine, predicate) {
    const state = engine.getState();
    if (predicate(state)) return Promise.resolve(state);
    return new Promise(resolve => {
        const unsubscribe = engine.subscribe(state => {
            if (!predicate(state)) return;
            unsubscribe();
            resolve(state);
        });
    });
}
