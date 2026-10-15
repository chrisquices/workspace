import {createErrorReporter, createNotifier} from 'workspace-packages/ui-interactions/internal/core';

export type PdfSource = string | Uint8Array | ArrayBuffer | Blob;
export type PdfFit = "none" | "width" | "page";

export type PdfError = {
    id: string;
    message: string;
    metadata: unknown | null;
};

export type PdfState = {
    status: "loading" | "password" | "ready" | "error";
    loading: boolean;
    ready: boolean;
    bytesLoaded: number;
    bytesTotal: number;
    loadedPercent: number | null;
    passwordRequired: boolean;
    passwordIncorrect: boolean;
    pageNumber: number;
    pageCount: number;
    canPreviousPage: boolean;
    canNextPage: boolean;
    rendering: boolean;
    renderFailed: boolean;
    renderedPageNumber: number;
    width: number;
    height: number;
    zoom: number;
    zoomPercent: number;
    minZoomPercent: number;
    maxZoomPercent: number;
    canZoomIn: boolean;
    canZoomOut: boolean;
    fit: PdfFit;
    rotation: number;
    keyboardShortcuts: boolean;
    downloading: boolean;
    extracting: boolean;
    extractedText: string | null;
    textPageNumber: number;
};

export type PdfConfig = {
    source: PdfSource;
    initialPage?: number;
    initialZoom?: number;
    minZoom?: number;
    maxZoom?: number;
    zoomStep?: number;
    initialRotation?: number;
    initialFit?: PdfFit;
    viewport?: HTMLElement | null;
    keyboardShortcuts?: boolean;
    password?: string;
    httpHeaders?: Record<string, string>;
    withCredentials?: boolean;
    /** Overrides the host window's pixel ratio when provided. */
    pixelRatio?: number;
    /** Caps the backing canvas allocation without changing its CSS dimensions. */
    maxCanvasPixels?: number;
    onChange?: (state: PdfState) => void;
    onError?: (error: PdfError) => void;
};

export type PdfEngine = {
    getState: () => PdfState;
    subscribe: (listener: (state: PdfState) => void) => () => void;
    /** Waits for automatic loading, or retries the same source after a load failure. */
    load: () => Promise<boolean>;
    setPage: (pageNumber: number) => boolean;
    setNextPage: () => boolean;
    setPreviousPage: () => boolean;
    setZoom: (zoom: number) => boolean;
    zoomIn: () => boolean;
    zoomOut: () => boolean;
    setFit: (fit: PdfFit) => boolean;
    setRotation: (rotation: number) => boolean;
    rotateClockwise: () => boolean;
    rotateCounterClockwise: () => boolean;
    setKeyboardShortcuts: (enabled: boolean) => boolean;
    listKeyboardShortcuts: () => Array<{id: string; keys: string[]; message: string}>;
    setPassword: (password: string) => boolean;
    applyRender: () => Promise<boolean>;
    /** Extracts the current page into state, ignoring results superseded by navigation or clearing. */
    collectText: () => Promise<boolean>;
    clearText: () => boolean;
    /** Returns embedded text without changing extraction state; scanned images require separate OCR. */
    collectPageText: (pageNumber?: number) => Promise<string | null>;
    createDownload: () => Promise<Blob | null>;
    /** Requests a browser download of the original PDF; does not wait for the file to be saved. */
    saveDocument: (filename?: string) => Promise<boolean>;
    destroy: () => Promise<void>;
};

// The vendored library stays behind this private boundary; consumers use only our contracts.
type PdfViewport = {width: number; height: number};
type PdfRenderTask = {promise: Promise<void>; cancel: () => void};
type PdfPage = {
    rotate: number;
    getViewport: (options: {scale: number; rotation: number}) => PdfViewport;
    render: (options: {canvas: HTMLCanvasElement; viewport: PdfViewport; transform?: number[]}) => PdfRenderTask;
    getTextContent: () => Promise<{items: Array<{str?: string; hasEOL?: boolean}>}>;
};
type PdfDocument = {
    numPages: number;
    getPage: (pageNumber: number) => Promise<PdfPage>;
    getData: () => Promise<Uint8Array>;
};
type PdfLoadingTask = {
    promise: Promise<PdfDocument>;
    onPassword: ((updatePassword: (password: string) => void, reason: number) => void) | null;
    onProgress: ((progress: {loaded: number; total?: number}) => void) | null;
    destroy: () => Promise<void>;
};
type PdfWorker = {destroy: () => void};
type PdfLibrary = {
    getDocument: (options: Record<string, unknown>) => PdfLoadingTask;
    PDFWorker: new (options: {port: Worker}) => PdfWorker;
    PasswordResponses: {INCORRECT_PASSWORD: number};
};

export function createPdf(canvas: HTMLCanvasElement, config: PdfConfig): PdfEngine {

    // region ===== Configuration =====================================================================================
    if (!config || typeof config !== "object" || Array.isArray(config)) {
        throw new TypeError("createPdf: 'config' must be an options object.");
    }

    const {
        source,
        initialPage = 1,
        initialZoom = 1,
        minZoom = 0.1,
        maxZoom = 8,
        zoomStep = 1.25,
        initialRotation = 0,
        initialFit = "none",
        viewport = canvas?.parentElement ?? null,
        keyboardShortcuts = true,
        password,
        httpHeaders,
        withCredentials = false,
        pixelRatio,
        maxCanvasPixels = 16_777_216,
        onChange,
        onError
    } = config;
    validateConfig();

    function validateConfig() {
        if (!canvas || typeof canvas.getContext !== "function" || typeof canvas.addEventListener !== "function" || typeof canvas.removeEventListener !== "function" || !canvas.style || typeof canvas.ownerDocument?.createElement !== "function" || !canvas.ownerDocument.defaultView) {
            throw new TypeError("createPdf: 'canvas' must be a canvas element with an owner document and window.");
        }
        if (!isValidSource(source)) {
            throw new TypeError("createPdf: the 'source' option must be a non-empty URL, Uint8Array, ArrayBuffer, or Blob.");
        }
        if (!Number.isInteger(initialPage) || initialPage < 1) {
            throw new TypeError("createPdf: the 'initialPage' option must be a positive integer.");
        }
        if (!Number.isFinite(initialZoom) || initialZoom <= 0 || !Number.isFinite(minZoom) || minZoom <= 0 || !Number.isFinite(maxZoom) || maxZoom <= 0) {
            throw new TypeError("createPdf: 'initialZoom', 'minZoom', and 'maxZoom' must be positive finite numbers.");
        }
        if (!Number.isFinite(zoomStep) || zoomStep <= 1) {
            throw new TypeError("createPdf: the 'zoomStep' option must be a finite number greater than 1.");
        }
        if (!Number.isInteger(initialRotation) || initialRotation % 90 !== 0) {
            throw new TypeError("createPdf: the 'initialRotation' option must be an integer multiple of 90 degrees.");
        }
        if (!["none", "width", "page"].includes(initialFit)) {
            throw new TypeError("createPdf: the 'initialFit' option must be 'none', 'width', or 'page'.");
        }
        if (viewport !== null && (typeof viewport?.getBoundingClientRect !== "function" || typeof viewport.addEventListener !== "function" || typeof viewport.removeEventListener !== "function" || viewport.ownerDocument !== canvas.ownerDocument)) {
            throw new TypeError("createPdf: 'viewport' must be an element in the canvas's document, or null.");
        }
        if (typeof keyboardShortcuts !== "boolean") {
            throw new TypeError("createPdf: the 'keyboardShortcuts' option must be a boolean.");
        }
        if (password !== undefined && typeof password !== "string") {
            throw new TypeError("createPdf: the 'password' option must be a string when provided.");
        }
        if (httpHeaders !== undefined && (!httpHeaders || typeof httpHeaders !== "object" || Array.isArray(httpHeaders) || !Object.values(httpHeaders).every(value => typeof value === "string"))) {
            throw new TypeError("createPdf: 'httpHeaders' must be an object containing string values.");
        }
        if (typeof withCredentials !== "boolean") {
            throw new TypeError("createPdf: the 'withCredentials' option must be a boolean.");
        }
        if (pixelRatio !== undefined && (!Number.isFinite(pixelRatio) || pixelRatio <= 0)) {
            throw new TypeError("createPdf: the 'pixelRatio' option must be a positive finite number.");
        }
        if (!Number.isInteger(maxCanvasPixels) || maxCanvasPixels < 1) {
            throw new TypeError("createPdf: the 'maxCanvasPixels' option must be a positive integer.");
        }
        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError("createPdf: the 'onChange' option must be a function when provided.");
        }
        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError("createPdf: the 'onError' option must be a function when provided.");
        }
        if (minZoom > maxZoom) {
            throw new TypeError("createPdf: 'minZoom' cannot exceed 'maxZoom'.");
        }
        if (initialFit !== "none" && !viewport) {
            throw new TypeError("createPdf: a 'viewport' is required when 'initialFit' is not 'none'.");
        }
    }
    // endregion

    // region ===== Instance State ====================================================================================
    const ownerDocument = canvas.ownerDocument;
    const defaultView = ownerDocument.defaultView!;
    const keyboardTarget = viewport ?? canvas;
    const originalCanvas = {width: canvas.width, height: canvas.height, styleWidth: canvas.style.width, styleHeight: canvas.style.height};
    // PDF.js transfers its data buffer to the worker. Retain our own copy for retries and caller isolation.
    const sourceBytes = typeof source === "string" || isBlobSource(source) ? null : new Uint8Array(source instanceof Uint8Array ? source : source as ArrayBuffer).slice();
    const headers = httpHeaders ? {...httpHeaders} : undefined;
    const reportError = createErrorReporter(onError);
    const notifier = createNotifier(getState);
    const subscribers = new WeakMap<(state: PdfState) => void, (state: PdfState) => void>();
    const cleanups: Array<() => void> = [];
    const downloadUrls = new Map<string, number | null>();
    let destroyed = false;
    let destroyPromise: Promise<void> | null = null;
    let status: PdfState["status"] = "loading";
    let bytesLoaded = 0;
    let bytesTotal = 0;
    let passwordIncorrect = false;
    let updatePassword: ((value: string) => void) | null = null;
    let currentPageNumber = initialPage;
    let pageCount = 0;
    let currentZoom = clampZoom(initialZoom);
    let currentFit = initialFit;
    let currentRotation = (initialRotation % 360 + 360) % 360;
    let keyboardShortcutsEnabled = keyboardShortcuts;
    let downloading = false;
    let extracting = false;
    let extractedText: string | null = null;
    let textPageNumber = 0;
    let textRevision = 0;
    let rendering = false;
    let renderFailed = false;
    let renderedPageNumber = 0;
    let width = 0;
    let height = 0;
    let renderRevision = 0;
    let renderTask: PdfRenderTask | null = null;
    let loadingTask: PdfLoadingTask | null = null;
    let documentCleanup: Promise<void> | null = null;
    let loadingPromise: Promise<boolean> | null = null;
    let sourceRequest: AbortController | null = null;
    let document: PdfDocument | null = null;
    let library: PdfLibrary | null = null;
    let assets: Readonly<Record<string, string>> = {};
    let workerPort: Worker | null = null;
    let workerObjectUrl: string | null = null;
    let pdfWorker: PdfWorker | null = null;
    let workerFailed = false;
    let rejectWorkerFailure: (error: Error) => void = function () {};
    const workerFailure = new Promise<never>(function (_, reject) { rejectWorkerFailure = reject; });
    let rejectDestroyed: (error: Error) => void = function () {};
    const destruction = new Promise<never>(function (_, reject) { rejectDestroyed = reject; });
    let observer: ResizeObserver | null = null;
    let viewportWidth = 0;
    let viewportHeight = 0;
    let viewportPixelRatio = 0;
    let lastState = getState();
    // endregion

    // region ===== State and Notifications ============================================================================
    function getState(): PdfState {
        return {
            status: status,
            loading: status === "loading",
            ready: status === "ready",
            bytesLoaded: bytesLoaded,
            bytesTotal: bytesTotal,
            loadedPercent: bytesTotal > 0 ? Math.min(100, Math.round(bytesLoaded / bytesTotal * 100)) : null,
            passwordRequired: status === "password",
            passwordIncorrect: passwordIncorrect,
            pageNumber: currentPageNumber,
            pageCount: pageCount,
            canPreviousPage: status === "ready" && currentPageNumber > 1,
            canNextPage: status === "ready" && currentPageNumber < pageCount,
            rendering: rendering,
            renderFailed: renderFailed,
            renderedPageNumber: renderedPageNumber,
            width: width,
            height: height,
            zoom: currentZoom,
            zoomPercent: Math.round(currentZoom * 100),
            minZoomPercent: minZoom * 100,
            maxZoomPercent: maxZoom * 100,
            canZoomIn: currentZoom < maxZoom,
            canZoomOut: currentZoom > minZoom,
            fit: currentFit,
            rotation: currentRotation,
            keyboardShortcuts: keyboardShortcutsEnabled,
            downloading: downloading,
            extracting: extracting,
            extractedText: extractedText,
            textPageNumber: textPageNumber
        };
    }

    function subscribe(listener: (state: PdfState) => void) {
        if (typeof listener !== "function") {
            throw new TypeError("createPdf: 'listener' must be a function.");
        }
        if (destroyed) return function unsubscribe() {};

        let wrapped = subscribers.get(listener);
        if (!wrapped) {
            wrapped = function (state) { listener({...state}); };
            subscribers.set(listener, wrapped);
        }
        return notifier.subscribe(wrapped);
    }

    function notify() {
        if (destroyed) return;

        const state = getState();
        if ((Object.keys(state) as Array<keyof PdfState>).every(key => Object.is(state[key], lastState[key]))) return;

        lastState = state;
        notifier.notify();
    }
    // endregion

    // region ===== Document Loading ==================================================================================
    function load(): Promise<boolean> {
        if (destroyed || workerFailed || !workerPort) return Promise.resolve(false);
        if (loadingPromise) return loadingPromise;
        if (document) return Promise.resolve(true);

        // Publish the promise before work starts, including reentrant calls from onChange.
        const pending = Promise.resolve().then(loadDocument);
        loadingPromise = pending;
        void pending.then(function () {
            if (loadingPromise === pending) loadingPromise = null;
        });
        return pending;
    }

    function setPassword(value: string) {
        if (destroyed) return false;
        if (typeof value !== "string") throw new TypeError("createPdf: 'password' must be a string.");
        if (!updatePassword) return false;

        const applyPassword = updatePassword;
        updatePassword = null;
        passwordIncorrect = false;
        status = "loading";
        notify();
        if (destroyed || workerFailed) return false;

        applyPassword(value);
        return true;
    }

    async function loadDocument() {
        if (destroyed || workerFailed) return false;

        status = "loading";
        bytesLoaded = 0;
        bytesTotal = 0;
        passwordIncorrect = false;
        resetText();
        notify();
        if (destroyed || workerFailed) return false;

        try {
            await clearDocument();
            if (destroyed || workerFailed) return false;

            const [pdf, resources] = await resolveOperation(Promise.all([
                import('workspace-packages/ui-interactions/internal/vendor/pdfjs/pdf'),
                import('workspace-packages/ui-interactions/internal/vendor/pdfjs/assets')
            ]));
            if (destroyed || workerFailed) return false;

            library = pdf as unknown as PdfLibrary;
            assets = resources.pdfAssets;
            pdfWorker ??= new library.PDFWorker({port: workerPort!});

            const data = await loadSource();
            if (destroyed || workerFailed) return false;

            const task = library.getDocument({
                data,
                password,
                ownerDocument,
                worker: pdfWorker,
                // Resource bytes are bundled locally, including CMaps and fonts for non-Latin documents.
                BinaryDataFactory: createBinaryDataFactory,
                useWorkerFetch: false,
                stopAtErrors: true
            });
            loadingTask = task;
            task.onProgress = function (progress) {
                if (destroyed || workerFailed || loadingTask !== task) return;

                bytesLoaded = Number.isFinite(progress.loaded) ? Math.max(0, progress.loaded) : 0;
                bytesTotal = Number.isFinite(progress.total) ? Math.max(0, progress.total!) : 0;
                notify();
            };
            task.onPassword = function (applyPassword, reason) {
                if (destroyed || workerFailed || loadingTask !== task) return;

                updatePassword = applyPassword;
                passwordIncorrect = reason === library!.PasswordResponses.INCORRECT_PASSWORD;
                status = "password";
                notify();
            };

            const loaded = await resolveOperation(task.promise);
            if (destroyed || workerFailed || loadingTask !== task) return false;

            document = loaded;
            pageCount = loaded.numPages;
            currentPageNumber = Math.min(currentPageNumber, pageCount);
            updatePassword = null;
            passwordIncorrect = false;
            status = "ready";
            notify();
            if (destroyed || workerFailed) return false;

            await applyRender();
            return !destroyed && !workerFailed;
        } catch (error) {
            if (destroyed || workerFailed) return false;

            status = "error";
            updatePassword = null;
            notify();
            if (!destroyed) reportError("document-load-failed", "The PDF could not be loaded.", error);
            return false;
        }
    }

    async function loadSource(): Promise<Uint8Array> {
        if (sourceBytes) return sourceBytes.slice();
        if (isBlobSource(source)) return new Uint8Array(await resolveOperation(source.arrayBuffer()));

        const request = new (defaultView as Window & typeof globalThis).AbortController();
        sourceRequest = request;
        let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
        let complete = false;
        try {
            const response = await resolveOperation(defaultView.fetch(new URL(source as string, ownerDocument.baseURI).href, {
                headers,
                credentials: withCredentials ? "include" : "same-origin",
                signal: request.signal
            }));
            if (!response.ok) throw new Error("The PDF request failed with HTTP " + response.status + ".");

            const length = Number(response.headers.get("content-length"));
            bytesTotal = Number.isSafeInteger(length) && length > 0 ? length : 0;
            notify();
            if (destroyed || workerFailed) throw new Error("The PDF request was cancelled.");

            if (!response.body) {
                const data = new Uint8Array(await resolveOperation(response.arrayBuffer()));
                complete = true;
                return data;
            }

            reader = response.body.getReader();
            const chunks: Uint8Array[] = [];
            while (true) {
                const {done, value} = await resolveOperation(reader.read());
                if (destroyed || workerFailed) throw new Error("The PDF request was cancelled.");
                if (done) break;

                chunks.push(value);
                bytesLoaded += value.byteLength;
                notify();
                if (destroyed || workerFailed) throw new Error("The PDF request was cancelled.");
            }

            complete = true;
            const data = new Uint8Array(bytesLoaded);
            let offset = 0;
            for (const chunk of chunks) {
                data.set(chunk, offset);
                offset += chunk.byteLength;
            }
            return data;
        } finally {
            if (!complete) request.abort();
            if (reader) {
                if (!complete) void reader.cancel().catch(function () {});
                reader.releaseLock();
            }
            if (sourceRequest === request) sourceRequest = null;
        }
    }

    // PDF.js constructs its factory with `new`; returning the adapter avoids instance state or classes.
    function createBinaryDataFactory() {
        return {fetch: loadBinaryData};
    }

    async function loadBinaryData({kind, filename}: {kind: string; filename: string}) {
        if (destroyed) throw new Error("The PDF engine has been destroyed.");

        const encoded = assets[kind + "/" + filename];
        if (!encoded) throw new Error("The PDF resource is unavailable: " + filename);

        return Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    }

    function clearDocument(): Promise<void> {
        if (documentCleanup) return documentCleanup;

        const task = loadingTask;
        loadingTask = null;
        document = null;
        updatePassword = null;
        if (!task) return Promise.resolve();

        task.onPassword = null;
        task.onProgress = null;
        const pending = Promise.race([task.destroy(), workerFailure]).finally(function () {
            if (documentCleanup === pending) documentCleanup = null;
        });
        documentCleanup = pending;
        return pending;
    }
    // endregion

    // region ===== Page and View Controls =============================================================================
    function setPage(value: number) {
        if (destroyed) return false;
        if (!Number.isInteger(value) || value < 1) throw new TypeError("createPdf: 'pageNumber' must be a positive integer.");
        if (!document || workerFailed || value > pageCount || value === currentPageNumber) return false;

        currentPageNumber = value;
        resetText();
        viewport?.scrollTo(0, 0);
        void applyRender();
        return true;
    }

    function setNextPage() {
        if (destroyed || currentPageNumber >= pageCount) return false;
        return setPage(currentPageNumber + 1);
    }

    function setPreviousPage() {
        if (destroyed || currentPageNumber <= 1) return false;
        return setPage(currentPageNumber - 1);
    }

    function setZoom(value: number) {
        if (destroyed) return false;
        if (!Number.isFinite(value) || value <= 0) throw new TypeError("createPdf: 'zoom' must be a positive finite number.");

        const next = clampZoom(value);
        if (next === currentZoom && currentFit === "none") return false;

        currentZoom = next;
        currentFit = "none";
        syncView();
        return true;
    }

    function zoomIn() {
        return setZoom(currentZoom * zoomStep);
    }

    function zoomOut() {
        return setZoom(currentZoom / zoomStep);
    }

    function setFit(value: PdfFit) {
        if (destroyed) return false;
        if (!["none", "width", "page"].includes(value)) throw new TypeError("createPdf: 'fit' must be 'none', 'width', or 'page'.");
        if (value !== "none" && !viewport) throw new TypeError("createPdf: a 'viewport' is required when 'fit' is not 'none'.");
        if (value === currentFit) return false;

        currentFit = value;
        syncView();
        return true;
    }

    function setRotation(value: number) {
        if (destroyed) return false;
        if (!Number.isInteger(value) || value % 90 !== 0) throw new TypeError("createPdf: 'rotation' must be an integer multiple of 90 degrees.");

        const next = (value % 360 + 360) % 360;
        if (next === currentRotation) return false;

        currentRotation = next;
        syncView();
        return true;
    }

    function rotateClockwise() {
        return setRotation(currentRotation + 90);
    }

    function rotateCounterClockwise() {
        return setRotation(currentRotation - 90);
    }

    function clampZoom(value: number) {
        return Math.min(maxZoom, Math.max(minZoom, value));
    }

    function syncView() {
        if (document && !workerFailed) void applyRender();
        else notify();
    }
    // endregion

    // region ===== Keyboard Shortcuts =================================================================================
    function setKeyboardShortcuts(enabled: boolean): boolean {
        if (destroyed) return false;
        if (typeof enabled !== "boolean") throw new TypeError("createPdf: keyboard shortcuts must be a boolean.");
        if (keyboardShortcutsEnabled === enabled) return true;

        keyboardShortcutsEnabled = enabled;
        notify();
        return true;
    }

    function listKeyboardShortcuts(): Array<{id: string; keys: string[]; message: string}> {
        return [
            {id: "previous-page", keys: ["ArrowLeft", "PageUp"], message: "Previous page"},
            {id: "next-page", keys: ["ArrowRight", "PageDown"], message: "Next page"},
            {id: "first-page", keys: ["Home"], message: "First page"},
            {id: "last-page", keys: ["End"], message: "Last page"},
            {id: "zoom-in", keys: ["+", "="], message: "Zoom in"},
            {id: "zoom-out", keys: ["-"], message: "Zoom out"},
            ...(viewport ? [{id: "fit-page", keys: ["0"], message: "Fit page"}] : []),
            {id: "rotate-clockwise", keys: ["r"], message: "Rotate clockwise"},
            {id: "rotate-counter-clockwise", keys: ["R"], message: "Rotate counterclockwise"}
        ];
    }

    function handleKeyboardShortcut(event: KeyboardEvent) {
        if (destroyed || !keyboardShortcutsEnabled || status !== "ready") return;
        if (shouldIgnoreKeyboardShortcut(event)) return;

        switch (event.key) {
            case "ArrowLeft":
            case "PageUp":
                setPreviousPage();
                break;
            case "ArrowRight":
            case "PageDown":
                setNextPage();
                break;
            case "Home":
                setPage(1);
                break;
            case "End":
                setPage(pageCount);
                break;
            case "+":
            case "=":
                zoomIn();
                break;
            case "-":
                zoomOut();
                break;
            case "0":
                if (!viewport) return;
                setFit("page");
                break;
            case "r":
                rotateClockwise();
                break;
            case "R":
                rotateCounterClockwise();
                break;
            default:
                return;
        }

        event.preventDefault();
    }

    function shouldIgnoreKeyboardShortcut(event: KeyboardEvent) {
        if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return true;

        for (const target of event.composedPath()) {
            const element = target as HTMLElement;
            if (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(element.tagName?.toUpperCase())) return true;
            if (target === keyboardTarget) break;
        }

        return false;
    }
    // endregion

    // region ===== Rendering =========================================================================================
    async function applyRender(): Promise<boolean> {
        if (destroyed || workerFailed || !document) return false;

        const revision = ++renderRevision;
        const pageNumber = currentPageNumber;
        const activeDocument = document;
        clearRender();
        rendering = true;
        renderFailed = false;
        notify();
        if (destroyed || workerFailed || revision !== renderRevision) return false;

        let scratch: HTMLCanvasElement | null = null;
        let task: PdfRenderTask | null = null;
        try {
            const page = await resolveOperation(activeDocument.getPage(pageNumber));
            if (destroyed || workerFailed || revision !== renderRevision) return false;

            const rotation = (page.rotate + currentRotation) % 360;
            const base = page.getViewport({scale: 1, rotation});
            if (currentFit !== "none") {
                const availableWidth = viewport!.clientWidth;
                const availableHeight = viewport!.clientHeight;
                // Hidden/collapsed hosts wait for ResizeObserver instead of allocating a giant canvas.
                if (availableWidth <= 0 || (currentFit === "page" && availableHeight <= 0)) {
                    rendering = false;
                    notify();
                    return false;
                }
                currentZoom = clampZoom(currentFit === "width" ? availableWidth / base.width : Math.min(availableWidth / base.width, availableHeight / base.height));
            }

            const pageViewport = page.getViewport({scale: currentZoom, rotation});
            const ratio = Math.min(getPixelRatio(), Math.sqrt(maxCanvasPixels / (pageViewport.width * pageViewport.height)), 16_384 / pageViewport.width, 16_384 / pageViewport.height);
            scratch = ownerDocument.createElement("canvas");
            scratch.width = Math.max(1, Math.min(maxCanvasPixels, Math.floor(pageViewport.width * ratio)));
            scratch.height = Math.max(1, Math.min(Math.floor(maxCanvasPixels / scratch.width), Math.floor(pageViewport.height * ratio)));
            task = page.render({
                canvas: scratch,
                viewport: pageViewport,
                transform: [scratch.width / pageViewport.width, 0, 0, scratch.height / pageViewport.height, 0, 0]
            });
            renderTask = task;
            await resolveOperation(task.promise);
            if (destroyed || workerFailed || revision !== renderRevision) return false;

            const context = canvas.getContext("2d");
            if (!context) throw new Error("The canvas does not provide a 2D rendering context.");

            // Commit a finished frame atomically; obsolete renders only ever touch their scratch canvas.
            canvas.width = scratch.width;
            canvas.height = scratch.height;
            canvas.style.width = pageViewport.width + "px";
            canvas.style.height = pageViewport.height + "px";
            context.drawImage(scratch, 0, 0);
            width = pageViewport.width;
            height = pageViewport.height;
            renderedPageNumber = pageNumber;
            rendering = false;
            renderTask = null;
            notify();
            return !destroyed && revision === renderRevision;
        } catch (error) {
            if (destroyed || workerFailed || revision !== renderRevision) return false;

            rendering = false;
            renderFailed = true;
            renderTask = null;
            notify();
            if (!destroyed && revision === renderRevision) reportError("page-render-failed", "The PDF page could not be rendered.", {pageNumber: pageNumber, cause: error});
            return false;
        } finally {
            if (renderTask === task) renderTask = null;
            if (scratch) {
                scratch.width = 0;
                scratch.height = 0;
            }
        }
    }

    function clearRender() {
        renderTask?.cancel();
        renderTask = null;
    }

    function getPixelRatio() {
        return pixelRatio ?? (defaultView.devicePixelRatio || 1);
    }

    function handleResize() {
        if (destroyed) return;

        const nextWidth = viewport?.clientWidth ?? 0;
        const nextHeight = viewport?.clientHeight ?? 0;
        const nextRatio = getPixelRatio();
        const changed = nextRatio !== viewportPixelRatio || (currentFit !== "none" && (nextWidth !== viewportWidth || nextHeight !== viewportHeight));
        viewportWidth = nextWidth;
        viewportHeight = nextHeight;
        viewportPixelRatio = nextRatio;
        if (changed && document) void applyRender();
    }
    // endregion

    // region ===== Text and Download =================================================================================
    async function collectText(): Promise<boolean> {
        if (destroyed || workerFailed || status !== "ready" || extracting) return false;

        const revision = ++textRevision;
        const pageNumber = currentPageNumber;
        extracting = true;
        notify();
        if (destroyed || workerFailed || revision !== textRevision) return false;

        const text = await collectPageText(pageNumber);
        if (destroyed || workerFailed || revision !== textRevision) return false;

        extracting = false;
        extractedText = text;
        textPageNumber = text === null ? 0 : pageNumber;
        notify();
        return text !== null;
    }

    function clearText(): boolean {
        if (destroyed || (!extracting && extractedText === null)) return false;

        resetText();
        notify();
        return true;
    }

    async function collectPageText(value = currentPageNumber): Promise<string | null> {
        if (destroyed || workerFailed) return null;
        if (!Number.isInteger(value) || value < 1) throw new TypeError("createPdf: 'pageNumber' must be a positive integer.");
        if (!document || value > pageCount) return null;

        try {
            const page = await resolveOperation(document.getPage(value));
            if (destroyed || workerFailed) return null;

            const content = await resolveOperation(page.getTextContent());
            if (destroyed || workerFailed) return null;

            return content.items.map(item => typeof item.str === "string" ? item.str + (item.hasEOL ? "\n" : "") : "").join("");
        } catch (error) {
            if (!destroyed && !workerFailed) reportError("text-extraction-failed", "Text could not be read from this PDF page.", {pageNumber: value, cause: error});
            return null;
        }
    }

    function resetText() {
        textRevision++;
        extracting = false;
        extractedText = null;
        textPageNumber = 0;
    }

    async function createDownload(): Promise<Blob | null> {
        if (destroyed || workerFailed || !document) return null;

        try {
            const data = await resolveOperation(document.getData());
            if (destroyed || workerFailed) return null;

            return new (defaultView as Window & typeof globalThis).Blob([new Uint8Array(data)], {type: "application/pdf"});
        } catch (error) {
            if (!destroyed && !workerFailed) reportError("document-download-failed", "The PDF could not be prepared for download.", error);
            return null;
        }
    }

    async function saveDocument(filename = "document.pdf"): Promise<boolean> {
        if (destroyed) return false;
        if (typeof filename !== "string" || !filename.trim()) throw new TypeError("createPdf: 'filename' must be a non-empty string.");
        if (workerFailed || status !== "ready" || downloading) return false;

        downloading = true;
        notify();
        let url: string | null = null;
        let link: HTMLAnchorElement | null = null;

        try {
            const blob = await createDownload();
            if (!blob || destroyed || workerFailed) return false;

            url = (defaultView as Window & typeof globalThis).URL.createObjectURL(blob);
            downloadUrls.set(url, null);
            const downloadUrl = url;
            // Keep the URL alive long enough for the browser to begin reading the file.
            downloadUrls.set(url, defaultView.setTimeout(function () { revokeDownloadUrl(downloadUrl); }, 1000));
            link = ownerDocument.createElement("a");
            link.href = url;
            link.download = filename;
            link.hidden = true;
            ownerDocument.body.append(link);
            link.click();
            return true;
        } catch (error) {
            if (url) revokeDownloadUrl(url);
            if (!destroyed && !workerFailed) reportError("document-download-failed", "The PDF could not be downloaded. Please try again.", error);
            return false;
        } finally {
            link?.remove();
            if (!destroyed) {
                downloading = false;
                notify();
            }
        }
    }

    function revokeDownloadUrl(url: string) {
        const timer = downloadUrls.get(url);
        if (timer === undefined) return;

        downloadUrls.delete(url);
        if (timer !== null) defaultView.clearTimeout(timer);
        (defaultView as Window & typeof globalThis).URL.revokeObjectURL(url);
    }
    // endregion

    // region ===== Lifecycle and Event Listeners ======================================================================
    function resolveOperation<T>(pending: Promise<T>): Promise<T> {
        return Promise.race([pending, workerFailure, destruction]);
    }

    function registerEventListener(target: EventTarget, type: string, handler: EventListener) {
        target.addEventListener(type, handler);
        cleanups.push(function () { target.removeEventListener(type, handler); });
    }

    function registerAllEventListeners() {

        // Worker failures must settle pending operations even when PDF.js never receives a reply.
        registerEventListener(workerPort!, "error", handleWorkerError);
        registerEventListener(workerPort!, "messageerror", handleWorkerError);

        // Viewport and screen density changes.
        registerEventListener(defaultView, "resize", handleResize);

        // Keyboard shortcuts stay scoped to this viewer.
        registerEventListener(keyboardTarget, "keydown", function (event) { handleKeyboardShortcut(event as KeyboardEvent); });
    }

    function handleWorkerError(event: Event) {
        if (destroyed || workerFailed) return;

        workerFailed = true;
        sourceRequest?.abort();
        rejectWorkerFailure(new Error("The PDF worker is unavailable."));
        renderRevision++;
        clearRender();
        rendering = false;
        resetText();
        status = "error";
        updatePassword = null;
        notify();
        if (!destroyed) reportError("pdf-worker-failed", "The PDF processor could not be started or stopped unexpectedly.", event);
    }

    function revokeWorkerUrl() {
        if (!workerObjectUrl) return;

        (defaultView as Window & typeof globalThis).URL.revokeObjectURL(workerObjectUrl);
        workerObjectUrl = null;
    }

    function destroy(): Promise<void> {
        if (destroyPromise) return destroyPromise;

        destroyed = true;
        downloading = false;
        resetText();
        rejectDestroyed(new Error("The PDF engine has been destroyed."));
        sourceRequest?.abort();
        renderRevision++;
        notifier.destroy();
        clearRender();
        observer?.disconnect();
        observer = null;
        for (const cleanup of cleanups.splice(0)) cleanup();
        for (const url of downloadUrls.keys()) revokeDownloadUrl(url);

        canvas.width = originalCanvas.width;
        canvas.height = originalCanvas.height;
        canvas.style.width = originalCanvas.styleWidth;
        canvas.style.height = originalCanvas.styleHeight;

        destroyPromise = clearDocument().catch(function () {}).then(function () {
            pdfWorker?.destroy();
            pdfWorker = null;
            workerPort?.terminate();
            workerPort = null;
            revokeWorkerUrl();
            assets = {};
        });
        return destroyPromise;
    }

    function init() {
        if (onChange) subscribe(onChange);
        void workerFailure.catch(function () {});
        void destruction.catch(function () {});

        try {
            viewport?.scrollTo(0, 0);

            // Keep the literal Worker/URL form so source-consuming bundlers emit the local worker.
            const {Worker} = defaultView as Window & typeof globalThis;
            try {
                workerPort = new Worker(new URL('./internal/vendor/pdfjs/pdf.worker.mjs', import.meta.url), {type: "module"});
            } catch (error) {
                if (!error || typeof error !== "object" || !("name" in error) || error.name !== "SecurityError") throw error;

                // A separate asset origin (including Vite) needs a same-origin module entry point.
                const moduleUrl = new URL('./internal/vendor/pdfjs/pdf.worker.mjs', import.meta.url).href;
                const host = defaultView as Window & typeof globalThis;
                workerObjectUrl = host.URL.createObjectURL(new host.Blob(["import " + JSON.stringify(moduleUrl) + ";"], {type: "text/javascript"}));
                workerPort = new Worker(workerObjectUrl, {type: "module"});
            }
            registerAllEventListeners();
            handleResize();
            const ResizeObserver = (defaultView as Window & typeof globalThis).ResizeObserver;
            if (viewport && ResizeObserver) {
                observer = new ResizeObserver(handleResize);
                observer.observe(viewport);
            }
            void load();
        } catch (error) {
            status = "error";
            workerFailed = true;
            observer?.disconnect();
            for (const cleanup of cleanups.splice(0)) cleanup();
            workerPort?.terminate();
            workerPort = null;
            revokeWorkerUrl();
            notify();
            if (!destroyed) reportError("pdf-setup-failed", "The PDF viewer could not be initialized in this browser.", error);
        }
    }
    // endregion

    init();
    return {
        getState,
        subscribe,
        load,
        setPage,
        setNextPage,
        setPreviousPage,
        setZoom,
        zoomIn,
        zoomOut,
        setFit,
        setRotation,
        rotateClockwise,
        rotateCounterClockwise,
        setKeyboardShortcuts,
        listKeyboardShortcuts,
        setPassword,
        applyRender,
        collectText,
        clearText,
        collectPageText,
        createDownload,
        saveDocument,
        destroy
    };
}

function isBlobSource(value: unknown): value is Blob {
    return !!value && typeof value === "object" && typeof (value as Blob).arrayBuffer === "function" && typeof (value as Blob).size === "number";
}

function isValidSource(value: unknown): value is PdfSource {
    if (typeof value === "string") return value.trim().length > 0;
    if (isBlobSource(value)) return Number.isFinite(value.size) && value.size > 0;
    if (ArrayBuffer.isView(value)) return Object.prototype.toString.call(value) === "[object Uint8Array]" && value.byteLength > 0;
    return Object.prototype.toString.call(value) === "[object ArrayBuffer]" && (value as ArrayBuffer).byteLength > 0;
}
