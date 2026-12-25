import { createMergedProperties } from "#headless/core/merge-properties.js";
import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { PdfReactiveConfig, PdfConfigInputFields } from "#headless/pdf/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { PdfConfigFields, PdfSource, PdfFit, PdfState, PdfOptions, PdfEngine, PdfRenderTask, PdfDocument, PdfLoadingTask, PdfWorker, PdfLibrary } from "#headless/pdf/types.js";

type PdfResourceRequest = { kind: string, filename: string };

export type { PdfConfigSnapshot, PdfReactiveConfig, PdfSource, PdfFit, PdfError, PdfState, PdfConfig, PdfOptions, PdfEngine } from "#headless/pdf/types.js";

export function createPdf(options: PdfOptions): PdfEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: canvas, config: config } = options;
    const {
        source: source,
        page: initialPage = 1,
        viewport: {
            zoom: {
                value: initialZoom = 1,
                min: minZoom = 0.1,
                max: maxZoom = 8,
                step: zoomStep = 1.25,
            } = {},
            rotation: initialRotation = 0,
            fit: initialFit = "none",
            element: viewport = canvas?.parentElement ?? null,
            rendering: {
                pixelRatio: pixelRatio,
                maxCanvasPixels: maxCanvasPixels = 16_777_216,
            } = {},
        } = {},
        shortcuts: {
            enabled: keyboardShortcuts = true,
        } = {},
        request: {
            password: password,
            httpHeaders: httpHeaders,
            withCredentials: withCredentials = false,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createPdf: 'options' must be an object.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createPdf: 'config' must be an options object.`);
        }

        if (!options.element || typeof options.element.getContext !== "function" || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function" || !options.element.style || typeof options.element.ownerDocument?.createElement !== "function" || !options.element.ownerDocument.defaultView) {
            throw new TypeError(`createPdf: 'element' must be a canvas element with an owner document and window.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof PdfConfigFields>) {
        if (update) {
            if (destroyed) return false;

            const { key: key, value: value } = update;
            const candidate = Object.assign({
                password: configValues.password,
                httpHeaders: configValues.httpHeaders,
                pixelRatio: configValues.pixelRatio,
                onChange: configValues.onChange,
                onError: configValues.onError,
                keyboardShortcutsEnabled: configValues.keyboardShortcutsEnabled,
                viewport: configValues.viewport,
                rotation: configValues.rotation,
                zoom: configValues.zoom,
                minZoom: configValues.minZoom,
                maxZoom: configValues.maxZoom,
                zoomStep: configValues.zoomStep,
                source: configValues.source,
                page: configValues.page,
                fit: configValues.fit,
                withCredentials: configValues.withCredentials,
                maxCanvasPixels: configValues.maxCanvasPixels,
            }, update.values as Partial<PdfConfigFields>, {
                [key]: value,
            });

            if (key === "source") {
                if (!isValidSource(value)) {
                    throw new TypeError(`source must be a non-empty URL, Uint8Array, ArrayBuffer, or Blob.`);
                }

                update.value = getSourceCopy(value);
            }

            if (key === "page") {
                if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
                    throw new TypeError(`page must be a positive integer.`);
                }

                if (document && value > pageCount) {
                    throw new RangeError(`page cannot exceed the loaded document's page count.`);
                }
            }

            if (key === "zoom" || key === "minZoom" || key === "maxZoom" || key === "pixelRatio") {
                if (key !== "pixelRatio" || value !== undefined) {
                    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
                        throw new TypeError(`${key} must be a positive finite number.`);
                    }
                }

                if ((key === "minZoom" && (value as number) > candidate.maxZoom) || (key === "maxZoom" && (value as number) < candidate.minZoom)) {
                    throw new TypeError(`viewport.zoom.min cannot exceed viewport.zoom.max.`);
                }
            }

            if (key === "zoomStep" && (typeof value !== "number" || !Number.isFinite(value) || value <= 1)) {
                throw new TypeError(`viewport.zoom.step must be a finite number greater than 1.`);
            }

            if (key === "rotation" && (typeof value !== "number" || !Number.isInteger(value) || value % 90 !== 0)) {
                throw new TypeError(`viewport.rotation must be an integer multiple of 90 degrees.`);
            }

            if (key === "fit") {
                if (value !== "none" && value !== "width" && value !== "page") {
                    throw new TypeError(`viewport.fit must be 'none', 'width', or 'page'.`);
                }

                if (value !== "none" && !candidate.viewport) {
                    throw new TypeError(`createPdf: a 'viewport.element' is required when 'viewport.fit' is not 'none'.`);
                }
            }

            if (key === "viewport") {
                if (value !== null && (!value || typeof value !== "object" || typeof (value as HTMLElement).getBoundingClientRect !== "function"
                    || typeof (value as HTMLElement).addEventListener !== "function" || typeof (value as HTMLElement).removeEventListener !== "function"
                    || (value as HTMLElement).ownerDocument !== ownerDocument)) {
                    throw new TypeError(`viewport.element must be an element in the canvas's document, or null.`);
                }

                if (value === null && candidate.fit !== "none") {
                    throw new TypeError(`createPdf: a 'viewport.element' is required when 'viewport.fit' is not 'none'.`);
                }
            }

            if ((key === "keyboardShortcutsEnabled" || key === "withCredentials") && typeof value !== "boolean") {
                throw new TypeError(`${key} must be a boolean.`);
            }

            if (key === "password" && value !== undefined && typeof value !== "string") {
                throw new TypeError(`request.password must be a string when provided.`);
            }

            if (key === "httpHeaders" && value !== undefined && (!value || typeof value !== "object" || Array.isArray(value)
                || !Object
                    .values(value)
                    .every(function (entry) { return typeof entry === "string"; }))) {
                throw new TypeError(`request.httpHeaders must be an object containing string values.`);
            }

            if (key === "maxCanvasPixels" && (typeof value !== "number" || !Number.isInteger(value) || value < 1)) {
                throw new TypeError(`viewport.rendering.maxCanvasPixels must be a positive integer.`);
            }

            if ((key === "onChange" || key === "onError") && value !== undefined && typeof value !== "function") {
                throw new TypeError(`${key} must be a function when provided.`);
            }

            return !destroyed;
        }

        if (!isValidSource(source)) {
            throw new TypeError(`source must be a non-empty URL, Uint8Array, ArrayBuffer, or Blob.`);
        }

        if (!Number.isInteger(initialPage) || initialPage < 1) {
            throw new TypeError(`page must be a positive integer.`);
        }

        if (!Number.isFinite(initialZoom) || initialZoom <= 0) {
            throw new TypeError(`viewport.zoom.value must be a positive finite number.`);
        }

        if (!Number.isFinite(minZoom) || minZoom <= 0) {
            throw new TypeError(`viewport.zoom.min must be a positive finite number.`);
        }

        if (!Number.isFinite(maxZoom) || maxZoom <= 0) {
            throw new TypeError(`viewport.zoom.max must be a positive finite number.`);
        }

        if (!Number.isFinite(zoomStep) || zoomStep <= 1) {
            throw new TypeError(`viewport.zoom.step must be a finite number greater than 1.`);
        }

        if (!Number.isInteger(initialRotation) || initialRotation % 90 !== 0) {
            throw new TypeError(`viewport.rotation must be an integer multiple of 90 degrees.`);
        }

        if (!["none", "width", "page"].includes(initialFit)) {
            throw new TypeError(`viewport.fit must be 'none', 'width', or 'page'.`);
        }

        if (viewport !== null && (typeof viewport?.getBoundingClientRect !== "function" || typeof viewport.addEventListener !== "function" || typeof viewport.removeEventListener !== "function" || viewport.ownerDocument !== canvas.ownerDocument)) {
            throw new TypeError(`viewport.element must be an element in the canvas's document, or null.`);
        }

        if (typeof keyboardShortcuts !== "boolean") {
            throw new TypeError(`shortcuts.enabled must be a boolean.`);
        }

        if (password !== undefined && typeof password !== "string") {
            throw new TypeError(`request.password must be a string when provided.`);
        }

        if (httpHeaders !== undefined && (!httpHeaders || typeof httpHeaders !== "object" || Array.isArray(httpHeaders) || !Object
            .values(httpHeaders)
            .every(function (value) {
                return typeof value === "string";
            }))) {
            throw new TypeError(`request.httpHeaders must be an object containing string values.`);
        }

        if (typeof withCredentials !== "boolean") {
            throw new TypeError(`request.withCredentials must be a boolean.`);
        }

        if (pixelRatio !== undefined && (!Number.isFinite(pixelRatio) || pixelRatio <= 0)) {
            throw new TypeError(`viewport.rendering.pixelRatio must be a positive finite number.`);
        }

        if (!Number.isInteger(maxCanvasPixels) || maxCanvasPixels < 1) {
            throw new TypeError(`viewport.rendering.maxCanvasPixels must be a positive integer.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

        if (minZoom > maxZoom) {
            throw new TypeError(`createPdf: 'viewport.zoom.min' cannot exceed 'viewport.zoom.max'.`);
        }

        if (initialFit !== "none" && !viewport) {
            throw new TypeError(`createPdf: a 'viewport.element' is required when 'viewport.fit' is not 'none'.`);
        }
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const ownerDocument = canvas.ownerDocument;
    const defaultView = ownerDocument.defaultView!;

    const originalCanvas = {
        width: canvas.width,
        height: canvas.height,
        styleWidth: canvas.style.width,
        styleHeight: canvas.style.height,
    };

    // PDF.js transfers its data buffer to the worker. Retain our own copy for retries and caller isolation.

    const configValues: PdfConfigFields = {
        source: getSourceCopy(source),
        page: initialPage,
        zoom: Math.min(maxZoom, Math.max(minZoom, initialZoom)),
        minZoom: minZoom,
        maxZoom: maxZoom,
        zoomStep: zoomStep,
        rotation: (initialRotation % 360 + 360) % 360,
        fit: initialFit,
        viewport: viewport,
        keyboardShortcutsEnabled: keyboardShortcuts,
        password: password,
        httpHeaders: httpHeaders ? createMergedProperties(httpHeaders) : undefined,
        withCredentials: withCredentials,
        pixelRatio: pixelRatio,
        maxCanvasPixels: maxCanvasPixels,
        onChange: onChange,
        onError: onError,
    };
    const downloadUrls = new Map<string, number | null>();
    let destroyed = false;
    let destroyPromise: Promise<void> | null = null;
    let status: PdfState["status"] = "loading";
    let bytesLoaded = 0;
    let bytesTotal = 0;
    let passwordIncorrect = false;
    let updatePassword: ((value: string) => void) | null = null;

    let pageCount = 0;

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
    let rejectWorkerFailure!: (error: Error) => void;
    const workerFailure = new Promise<never>(function (_, reject) {
        rejectWorkerFailure = reject;
    });

    let rejectDestroyed!: (error: Error) => void;
    const destruction = new Promise<never>(function (_, reject) {
        rejectDestroyed = reject;
    });
    let observer: ResizeObserver | null = null;
    let viewportWidth = 0;
    let viewportHeight = 0;
    let viewportPixelRatio = 0;
    let documentRevision = 0;
    let rejectDocumentChanged!: (error: Error) => void;
    let documentChanged = new Promise<never>(function (_, reject) { rejectDocumentChanged = reject; });

    function init() {
        subscribe(function (state) {
            if (configValues.onChange) {
                callConsumer(configValues.onChange, state);
            }
        });

        void documentChanged.catch(function () {});

        void workerFailure.catch(function () {
        });
        void destruction.catch(function () {
        });

        try {
            configValues.viewport?.scrollTo(0, 0);

            // Both launch paths use one external worker asset.
            const workerUrl = new URL("pdfjs-dist/build/pdf.worker.mjs?no-inline", import.meta.url);
            const { Worker: Worker } = defaultView as Window & typeof globalThis;

            try {
                workerPort = new Worker(workerUrl, {
                    type: "module",
                });
            } catch (error) {
                if (!error || typeof error !== "object" || !("name" in error) || error.name !== "SecurityError") {
                    throw error;
                }

                // A separate asset origin (including Vite) needs a same-origin module entry point.
                const host = defaultView as Window & typeof globalThis;

                workerObjectUrl = host.URL.createObjectURL(new host.Blob(["import " + JSON.stringify(workerUrl.href) + ";"], {
                    type: "text/javascript",
                }));
                workerPort = new Worker(workerObjectUrl, {
                    type: "module",
                });
            }

            registerAllEventListeners();
            handleResize();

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

            if (!destroyed) {
                reportError("pdf-setup-failed", "The PDF viewer could not be initialized in this browser.", error);
            }
        }
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = [];
    let viewportCleanup: (() => void) | null = null;

    function registerEventListener(target: EventTarget, type: string, handler: EventListener) {
        target.addEventListener(type, handler);
        cleanups.push(removeEventListener);

        function removeEventListener() {
            target.removeEventListener(type, handler);
        }

        return removeEventListener;
    }

    function registerAllEventListeners() {

        // Worker failures must settle pending operations even when PDF.js never receives a reply.
        registerEventListener(workerPort!, "error", handleWorkerError);
        registerEventListener(workerPort!, "messageerror", handleWorkerError);

        // Viewport and screen density changes.
        registerEventListener(defaultView, "resize", handleResize);
        registerViewportEventListeners();
    }

    function registerViewportEventListeners() {
        if (viewportCleanup) {
            viewportCleanup();

            const index = cleanups.indexOf(viewportCleanup);

            if (index !== -1) cleanups.splice(index, 1);
        }

        observer?.disconnect();

        const target = configValues.viewport ?? canvas;

        // Keyboard shortcuts stay scoped to the current viewer.
        const detach = registerEventListener(target, "keydown", function (event) { handleKeyboardShortcut(event as KeyboardEvent); });

        viewportCleanup = detach;
        const ResizeObserver = (defaultView as Window & typeof globalThis).ResizeObserver;

        if (configValues.viewport && ResizeObserver) {
            observer ??= new ResizeObserver(handleResize);

            observer.observe(configValues.viewport);
        }
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier(getState);
    const subscribers = new WeakMap<(state: PdfState) => void, (state: PdfState) => void>();
    let lastState: PdfState | null = null;

    function subscribe(listener: (state: PdfState) => void) {
        if (typeof listener !== "function") {
            throw new TypeError(`createPdf: 'listener' must be a function.`);
        }

        if (destroyed) {
            return function unsubscribe() {
            };
        }

        let wrapped = subscribers.get(listener);

        if (!wrapped) {
            function callListener(state: PdfState) {
                listener({
                    config: state.config,
                    status: state.status,
                    loading: state.loading,
                    ready: state.ready,
                    bytesLoaded: state.bytesLoaded,
                    bytesTotal: state.bytesTotal,
                    loadedPercent: state.loadedPercent,
                    passwordRequired: state.passwordRequired,
                    passwordIncorrect: state.passwordIncorrect,
                    pageNumber: state.pageNumber,
                    pageCount: state.pageCount,
                    canPreviousPage: state.canPreviousPage,
                    canNextPage: state.canNextPage,
                    rendering: state.rendering,
                    renderFailed: state.renderFailed,
                    renderedPageNumber: state.renderedPageNumber,
                    width: state.width,
                    height: state.height,
                    zoom: state.zoom,
                    zoomPercent: state.zoomPercent,
                    minZoomPercent: state.minZoomPercent,
                    maxZoomPercent: state.maxZoomPercent,
                    canZoomIn: state.canZoomIn,
                    canZoomOut: state.canZoomOut,
                    fit: state.fit,
                    rotation: state.rotation,
                    keyboardShortcuts: state.keyboardShortcuts,
                    downloading: state.downloading,
                    extracting: state.extracting,
                    extractedText: state.extractedText,
                    textPageNumber: state.textPageNumber,
                });
            }

            wrapped = callListener;

            subscribers.set(listener, wrapped);
        }

        return notifier.subscribe(wrapped);
    }

    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        const state = getState();

        if (lastState && (Object
            .keys(state) as Array<keyof PdfState>)
            .every(function (key) {
                return Object.is(state[key], lastState![key]);
            })) {
            return;
        }

        lastState = state;

        notifier.notify();
    }

    function getState(): PdfState {
        return {
            config: configuration.getSnapshot(),
            status: status,
            loading: status === "loading",
            ready: status === "ready",
            bytesLoaded: bytesLoaded,
            bytesTotal: bytesTotal,
            loadedPercent: bytesTotal > 0 ? Math.min(100, Math.round(bytesLoaded / bytesTotal * 100)) : null,
            passwordRequired: status === "password",
            passwordIncorrect: passwordIncorrect,
            pageNumber: configValues.page,
            pageCount: pageCount,
            canPreviousPage: status === "ready" && configValues.page > 1,
            canNextPage: status === "ready" && configValues.page < pageCount,
            rendering: rendering,
            renderFailed: renderFailed,
            renderedPageNumber: renderedPageNumber,
            width: width,
            height: height,
            zoom: configValues.zoom,
            zoomPercent: Math.round(configValues.zoom * 100),
            minZoomPercent: configValues.minZoom * 100,
            maxZoomPercent: configValues.maxZoom * 100,
            canZoomIn: configValues.zoom < configValues.maxZoom,
            canZoomOut: configValues.zoom > configValues.minZoom,
            fit: configValues.fit,
            rotation: configValues.rotation,
            keyboardShortcuts: configValues.keyboardShortcutsEnabled,
            downloading: downloading,
            extracting: extracting,
            extractedText: extractedText,
            textPageNumber: textPageNumber,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<PdfConfigFields, PdfReactiveConfig>({
        layout: configurationLayout,
        applyOrder: ["viewport", "minZoom", "maxZoom", "rotation", "fit", "zoom"],
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        read: {
            source: function () { return getSourceCopy(configValues.source); },
        },
        apply: {
            source: setSource,
            page: setPage,
            zoom: setZoom,

            minZoom: function (value, update) { setZoomBounds(value, update.values?.maxZoom as number ?? configValues.maxZoom, update.values?.zoom as number ?? configValues.zoom); },

            maxZoom: function (value, update) { setZoomBounds(update.values?.minZoom as number ?? configValues.minZoom, value, update.values?.zoom as number ?? configValues.zoom); },

            rotation: setRotation,
            fit: setFit,
            viewport: setViewport,
            keyboardShortcutsEnabled: setKeyboardShortcuts,
            password: setPassword,
            httpHeaders: setHttpHeaders,
            withCredentials: setWithCredentials,
            pixelRatio: setPixelRatio,
            maxCanvasPixels: setMaxCanvasPixels,

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (destroyed) return;

            reportError("config-update-failed", "A PDF setting could not be updated.", {
                key: update.key,
                error: error,
            });
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    function handleWorkerError(event: Event) {
        if (destroyed || workerFailed) return;

        workerFailed = true;

        sourceRequest?.abort();
        rejectWorkerFailure(new Error(`The PDF worker is unavailable.`));

        renderRevision++;

        clearRender();

        rendering = false;

        resetText();

        status = "error";
        updatePassword = null;

        notify();

        if (!destroyed) {
            reportError("pdf-worker-failed", "The PDF processor could not be started or stopped unexpectedly.", event);
        }
    }

    // endregion

    // region --- Document Loading -------------------------------------------------------------------------------------
    function resolveOperation<T>(pending: Promise<T>): Promise<T> {
        return Promise.race([pending, workerFailure, destruction, documentChanged]);
    }

    function load(): Promise<boolean> {
        if (destroyed || workerFailed || !workerPort) {
            return Promise.resolve(false);
        }

        if (loadingPromise) return loadingPromise;
        if (document) return Promise.resolve(true);

        const revision = documentRevision;
        const pending = Promise
            .resolve()
            .then(function () { return loadDocument(revision); });

        loadingPromise = pending;
        void pending.then(function () {
            if (loadingPromise === pending) {
                loadingPromise = null;
            }
        });
        return pending;
    }

    function setPassword(value: string | undefined) {
        if (destroyed || (value === configValues.password && !updatePassword)) {
            return;
        }

        configValues.password = value;
        if (!updatePassword || value === undefined) return;

        const applyPassword = updatePassword;
        const revision = documentRevision;

        updatePassword = null;
        passwordIncorrect = false;
        status = "loading";

        notify();

        if (destroyed || workerFailed || revision !== documentRevision || configValues.password === undefined) {
            return;
        }

        applyPassword(configValues.password);
    }

    async function loadDocument(revision: number) {
        if (destroyed || workerFailed || revision !== documentRevision) {
            return false;
        }

        status = "loading";
        bytesLoaded = 0;
        bytesTotal = 0;
        passwordIncorrect = false;

        resetText();
        notify();

        if (destroyed || workerFailed || revision !== documentRevision) {
            return false;
        }

        try {
            await clearDocument();

            if (destroyed || workerFailed || revision !== documentRevision) {
                return false;
            }

            const [pdf, resources] = await resolveOperation(Promise.all([
                import("pdfjs-dist"),
                import("virtual:pdf-assets"),
            ]));

            if (destroyed || workerFailed || revision !== documentRevision) {
                return false;
            }

            library = pdf as unknown as PdfLibrary;
            assets = resources.pdfAssets;
            pdfWorker ??= new library.PDFWorker({
                port: workerPort!,
            });

            const data = await loadSource(revision);

            if (destroyed || workerFailed || revision !== documentRevision) {
                return false;
            }

            let submittedPassword = configValues.password;
            const task = library.getDocument({
                data: data,
                password: submittedPassword,
                ownerDocument: ownerDocument,
                worker: pdfWorker,

                // Resource bytes are bundled locally, including CMaps and fonts for non-Latin documents.
                BinaryDataFactory: createBinaryDataFactory,
                useWorkerFetch: false,
                stopAtErrors: true,
            });

            loadingTask = task;
            task.onProgress = function (progress) {
                if (destroyed || workerFailed || revision !== documentRevision || loadingTask !== task) {
                    return;
                }

                bytesLoaded = Number.isFinite(progress.loaded) ? Math.max(0, progress.loaded) : 0;
                bytesTotal = Number.isFinite(progress.total) ? Math.max(0, progress.total!) : 0;

                notify();
            };
            task.onPassword = function (applyPassword, reason) {
                if (destroyed || workerFailed || revision !== documentRevision || loadingTask !== task) {
                    return;
                }

                function applyLatestPassword(value: string) {
                    submittedPassword = value;

                    applyPassword(value);
                }

                updatePassword = applyLatestPassword;
                passwordIncorrect = reason === library!.PasswordResponses.INCORRECT_PASSWORD;
                status = "password";

                notify();

                if (!destroyed && !workerFailed && revision === documentRevision && typeof updatePassword === "function"
                    && configValues.password !== undefined && configValues.password !== submittedPassword) {
                    setPassword(configValues.password);
                }
            };

            const loaded = await resolveOperation(task.promise);

            if (destroyed || workerFailed || revision !== documentRevision || loadingTask !== task) {
                return false;
            }

            document = loaded;
            pageCount = loaded.numPages;
            configValues.page = Math.min(configValues.page, pageCount);
            updatePassword = null;
            passwordIncorrect = false;
            status = "ready";

            notify();

            if (destroyed || workerFailed || revision !== documentRevision) {
                return false;
            }

            await applyRender();

            return !destroyed && !workerFailed && revision === documentRevision;
        } catch (error) {
            if (destroyed || workerFailed || revision !== documentRevision) {
                return false;
            }

            status = "error";
            updatePassword = null;

            notify();

            if (!destroyed && revision === documentRevision) {
                reportError("document-load-failed", "The PDF could not be loaded.", error);
            }

            return false;
        }
    }

    async function loadSource(revision: number): Promise<Uint8Array> {
        const source = configValues.source;

        if (source instanceof Uint8Array) {
            return source.slice();
        }

        if (Object.prototype.toString.call(source) === "[object ArrayBuffer]") {
            return new Uint8Array(source as ArrayBuffer).slice();
        }

        if (isBlobSource(source)) {
            return new Uint8Array(await resolveOperation(source.arrayBuffer()));
        }

        const request = new (defaultView as Window & typeof globalThis).AbortController();

        sourceRequest = request;
        let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
        let complete = false;

        try {
            const response = await resolveOperation(defaultView.fetch(new URL(source as string, ownerDocument.baseURI).href, {
                headers: configValues.httpHeaders ? createMergedProperties(configValues.httpHeaders) : undefined,
                credentials: configValues.withCredentials ? "include" : "same-origin",
                signal: request.signal,
            }));

            if (!response.ok) {
                throw new Error(`The PDF request failed with HTTP ${response.status}.`);
            }

            const length = Number(response.headers.get("content-length"));

            bytesTotal = Number.isSafeInteger(length) && length > 0 ? length : 0;

            notify();

            if (destroyed || workerFailed || revision !== documentRevision) {
                throw new Error(`The PDF request was cancelled.`);
            }

            if (!response.body) {
                const data = new Uint8Array(await resolveOperation(response.arrayBuffer()));

                complete = true;
                return data;
            }

            reader = response.body.getReader();
            const chunks: Uint8Array[] = [];

            while (true) {
                const { done: done, value: value } = await resolveOperation(reader.read());

                if (destroyed || workerFailed || revision !== documentRevision) {
                    throw new Error(`The PDF request was cancelled.`);
                }

                if (done) break;

                chunks.push(value);

                bytesLoaded += value.byteLength;

                notify();

                if (destroyed || workerFailed || revision !== documentRevision) {
                    throw new Error(`The PDF request was cancelled.`);
                }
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
                if (!complete) {
                    void reader
                        .cancel()
                        .catch(function () {
                        });
                }

                reader.releaseLock();
            }

            if (sourceRequest === request) {
                sourceRequest = null;
            }
        }
    }

    // PDF.js constructs its factory with `new`; returning the adapter avoids instance state or classes.
    function createBinaryDataFactory() {
        return {
            fetch: loadBinaryData,
        };
    }

    async function loadBinaryData({ kind: kind, filename: filename }: PdfResourceRequest) {
        if (destroyed) {
            throw new Error(`The PDF engine has been destroyed.`);
        }

        const encoded = assets[kind + "/" + filename];

        if (!encoded) {
            throw new Error(`The PDF resource is unavailable: ${filename}.`);
        }

        return Uint8Array.from(
            atob(encoded),
            function (character) {
                return character.charCodeAt(0);
            },
        );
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
        const pending = Promise
            .race([task.destroy(), workerFailure])
            .finally(function () {
                if (documentCleanup === pending) {
                    documentCleanup = null;
                }
            });

        documentCleanup = pending;
        return pending;
    }

    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    function setSource(value: PdfSource) {
        if (destroyed || workerFailed || Object.is(value, configValues.source)) {
            return;
        }

        configValues.source = value;

        replaceDocument();
    }

    function replaceDocument() {
        if (destroyed || workerFailed) return;

        documentRevision++;

        rejectDocumentChanged(new Error(`The PDF source changed.`));

        documentChanged = new Promise<never>(function (_, reject) { rejectDocumentChanged = reject; });
        void documentChanged.catch(function () {});

        sourceRequest?.abort();

        renderRevision++;

        clearRender();

        void clearDocument().catch(function () {});
        loadingPromise = null;
        pageCount = 0;
        status = "loading";
        bytesLoaded = 0;
        bytesTotal = 0;
        passwordIncorrect = false;
        downloading = false;
        rendering = false;
        renderFailed = false;
        renderedPageNumber = 0;

        resetText();
        notify();

        void load();
    }

    function setHttpHeaders(value: PdfConfigInputFields["httpHeaders"]) {
        const previous = configValues.httpHeaders;

        if (value === previous || (value && previous && Object.keys(value).length === Object.keys(previous).length
            && Object
                .keys(value)
                .every(function (key) { return value[key] === previous[key]; }))) {
            return;
        }

        configValues.httpHeaders = value;

        if (typeof configValues.source === "string") {
            replaceDocument();
        }
    }

    function setWithCredentials(value: boolean) {
        if (value === configValues.withCredentials) return;

        configValues.withCredentials = value;

        if (typeof configValues.source === "string") {
            replaceDocument();
        }
    }

    function setZoomBounds(minimum: number, maximum: number, zoom: number) {
        if (minimum === configValues.minZoom && maximum === configValues.maxZoom) {
            return;
        }

        configValues.minZoom = minimum;
        configValues.maxZoom = maximum;
        configValues.zoom = clampZoom(zoom);

        syncView();
    }

    function setViewport(value: HTMLElement | null) {
        if (value === configValues.viewport) return;

        const previous = configValues.viewport;

        configValues.viewport = value;

        try {
            registerViewportEventListeners();
        } catch (error) {
            configValues.viewport = previous;

            registerViewportEventListeners();

            throw error;
        }

        viewportWidth = value?.clientWidth ?? 0;
        viewportHeight = value?.clientHeight ?? 0;

        syncView();
    }

    function setPixelRatio(value: number | undefined) {
        if (value === configValues.pixelRatio) return;

        configValues.pixelRatio = value;

        handleResize();
    }

    function setMaxCanvasPixels(value: number) {
        if (value === configValues.maxCanvasPixels) return;

        configValues.maxCanvasPixels = value;

        syncView();
    }

    // endregion

    // region --- Page and View Controls -------------------------------------------------------------------------------
    function setPage(value: number) {
        if (destroyed || workerFailed || (document && value > pageCount) || value === configValues.page) {
            return false;
        }

        configValues.page = value;

        resetText();
        configValues.viewport?.scrollTo(0, 0);
        syncView();

        return true;
    }

    function setNextPage() {
        if (destroyed || configValues.page >= pageCount) {
            return false;
        }

        return setPage(configValues.page + 1);
    }

    function setPreviousPage() {
        if (destroyed || configValues.page <= 1) {
            return false;
        }

        return setPage(configValues.page - 1);
    }

    function setZoom(value: number) {
        if (destroyed) return false;

        const next = clampZoom(value);

        if (next === configValues.zoom && configValues.fit === "none") {
            return false;
        }

        configValues.zoom = next;
        configValues.fit = "none";

        syncView();

        return true;
    }

    function zoomIn() {
        return setZoom(configValues.zoom * configValues.zoomStep);
    }

    function zoomOut() {
        return setZoom(configValues.zoom / configValues.zoomStep);
    }

    function setFit(value: PdfFit) {
        if (destroyed || value === configValues.fit) {
            return false;
        }

        configValues.fit = value;

        syncView();

        return true;
    }

    function setRotation(value: number) {
        if (destroyed) return false;

        const next = (value % 360 + 360) % 360;

        if (next === configValues.rotation) return false;

        configValues.rotation = next;

        syncView();

        return true;
    }

    function rotateClockwise() {
        return setRotation(configValues.rotation + 90);
    }

    function rotateCounterClockwise() {
        return setRotation(configValues.rotation - 90);
    }

    function clampZoom(value: number) {
        return Math.min(configValues.maxZoom, Math.max(configValues.minZoom, value));
    }

    function syncView() {
        if (document && !workerFailed) {
            void applyRender();
        } else {
            notify();
        }
    }

    // endregion

    // region --- Keyboard Shortcuts -----------------------------------------------------------------------------------
    function setKeyboardShortcuts(value: boolean) {
        if (destroyed || configValues.keyboardShortcutsEnabled === value) {
            return;
        }

        configValues.keyboardShortcutsEnabled = value;

        notify();
    }

    function listKeyboardShortcuts(): Array<{ id: string, keys: string[], message: string }> {
        return [
            {
                id: "previous-page",
                keys: ["ArrowLeft", "PageUp"],
                message: "Previous page",
            },
            {
                id: "next-page",
                keys: ["ArrowRight", "PageDown"],
                message: "Next page",
            },
            {
                id: "first-page",
                keys: ["Home"],
                message: "First page",
            },
            {
                id: "last-page",
                keys: ["End"],
                message: "Last page",
            },
            {
                id: "zoom-in",
                keys: ["+", "="],
                message: "Zoom in",
            },
            {
                id: "zoom-out",
                keys: ["-"],
                message: "Zoom out",
            },
            ...(configValues.viewport
                ? [
                        {
                            id: "fit-page",
                            keys: ["0"],
                            message: "Fit page",
                        },
                    ]
                : []),
            {
                id: "rotate-clockwise",
                keys: ["r"],
                message: "Rotate clockwise",
            },
            {
                id: "rotate-counter-clockwise",
                keys: ["R"],
                message: "Rotate counterclockwise",
            },
        ];
    }

    function handleKeyboardShortcut(event: KeyboardEvent) {
        if (destroyed || !configValues.keyboardShortcutsEnabled || status !== "ready") {
            return;
        }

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
                if (!configValues.viewport) return;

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
        if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) {
            return true;
        }

        for (const target of event.composedPath()) {
            const element = target as HTMLElement;

            if (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(element.tagName?.toUpperCase())) {
                return true;
            }

            if (target === (configValues.viewport ?? canvas)) {
                break;
            }
        }

        return false;
    }

    // endregion

    // region --- Rendering --------------------------------------------------------------------------------------------
    async function applyRender(): Promise<boolean> {
        if (destroyed || workerFailed || !document) {
            return false;
        }

        const revision = ++renderRevision;
        const pageNumber = configValues.page;
        const activeDocument = document;

        clearRender();

        rendering = true;
        renderFailed = false;

        notify();

        if (destroyed || workerFailed || revision !== renderRevision) {
            return false;
        }

        let scratch: HTMLCanvasElement | null = null;
        let task: PdfRenderTask | null = null;

        try {
            const page = await resolveOperation(activeDocument.getPage(pageNumber));

            if (destroyed || workerFailed || revision !== renderRevision) {
                return false;
            }

            const rotation = (page.rotate + configValues.rotation) % 360;
            const base = page.getViewport({
                scale: 1,
                rotation: rotation,
            });

            if (configValues.fit !== "none") {
                const availableWidth = configValues.viewport!.clientWidth;
                const availableHeight = configValues.viewport!.clientHeight;

                // Hidden/collapsed hosts wait for ResizeObserver instead of allocating a giant canvas.
                if (availableWidth <= 0 || (configValues.fit === "page" && availableHeight <= 0)) {
                    rendering = false;

                    notify();

                    return false;
                }

                configValues.zoom = clampZoom(configValues.fit === "width" ? availableWidth / base.width : Math.min(availableWidth / base.width, availableHeight / base.height));
            }

            const pageViewport = page.getViewport({
                scale: configValues.zoom,
                rotation: rotation,
            });
            const ratio = Math.min(getPixelRatio(), Math.sqrt(configValues.maxCanvasPixels / (pageViewport.width * pageViewport.height)), 16_384 / pageViewport.width, 16_384 / pageViewport.height);

            scratch = ownerDocument.createElement("canvas");
            scratch.width = Math.max(1, Math.min(configValues.maxCanvasPixels, Math.floor(pageViewport.width * ratio)));
            scratch.height = Math.max(1, Math.min(Math.floor(configValues.maxCanvasPixels / scratch.width), Math.floor(pageViewport.height * ratio)));
            task = page.render({
                canvas: scratch,
                viewport: pageViewport,
                transform: [scratch.width / pageViewport.width, 0, 0, scratch.height / pageViewport.height, 0, 0],
            });
            renderTask = task;

            await resolveOperation(task.promise);

            if (destroyed || workerFailed || revision !== renderRevision) {
                return false;
            }

            const context = canvas.getContext("2d");

            if (!context) {
                throw new Error(`The canvas does not provide a 2D rendering context.`);
            }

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
            if (destroyed || workerFailed || revision !== renderRevision) {
                return false;
            }

            rendering = false;
            renderFailed = true;
            renderTask = null;

            notify();

            if (!destroyed && revision === renderRevision) {
                reportError("page-render-failed", "The PDF page could not be rendered.", {
                    pageNumber: pageNumber,
                    cause: error,
                });
            }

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
        return configValues.pixelRatio ?? (defaultView.devicePixelRatio || 1);
    }

    function handleResize() {
        if (destroyed) return;

        const nextWidth = configValues.viewport?.clientWidth ?? 0;
        const nextHeight = configValues.viewport?.clientHeight ?? 0;
        const nextRatio = getPixelRatio();
        const changed = nextRatio !== viewportPixelRatio || (configValues.fit !== "none" && (nextWidth !== viewportWidth || nextHeight !== viewportHeight));

        viewportWidth = nextWidth;
        viewportHeight = nextHeight;
        viewportPixelRatio = nextRatio;
        if (changed && document) void applyRender();
    }

    // endregion

    // region --- Text and Download ------------------------------------------------------------------------------------
    async function collectText(): Promise<boolean> {
        if (destroyed || workerFailed || status !== "ready" || extracting) {
            return false;
        }

        const revision = ++textRevision;
        const pageNumber = configValues.page;

        extracting = true;

        notify();

        if (destroyed || workerFailed || revision !== textRevision) {
            return false;
        }

        const text = await collectPageText(pageNumber);

        if (destroyed || workerFailed || revision !== textRevision) {
            return false;
        }

        extracting = false;
        extractedText = text;
        textPageNumber = text === null ? 0 : pageNumber;

        notify();

        return text !== null;
    }

    function clearText(): boolean {
        if (destroyed || (!extracting && extractedText === null)) {
            return false;
        }

        resetText();
        notify();

        return true;
    }

    async function collectPageText(value = configValues.page): Promise<string | null> {
        if (destroyed || workerFailed) return null;

        if (!Number.isInteger(value) || value < 1) {
            throw new TypeError(`createPdf: 'pageNumber' must be a positive integer.`);
        }

        if (!document || value > pageCount) return null;

        const revision = documentRevision;

        try {
            const page = await resolveOperation(document.getPage(value));

            if (destroyed || workerFailed || revision !== documentRevision) {
                return null;
            }

            const content = await resolveOperation(page.getTextContent());

            if (destroyed || workerFailed || revision !== documentRevision) {
                return null;
            }

            return content.items
                .map(function (item) {
                    if (typeof item.str === "string") {
                        return item.str + (item.hasEOL ? "\n" : "");
                    }

                    return "";
                })
                .join("");
        } catch (error) {
            if (!destroyed && !workerFailed && revision === documentRevision) {
                reportError("text-extraction-failed", "Text could not be read from this PDF page.", {
                    pageNumber: value,
                    cause: error,
                });
            }

            return null;
        }
    }

    async function createDownload(): Promise<Blob | null> {
        if (destroyed || workerFailed || !document) {
            return null;
        }

        const revision = documentRevision;

        try {
            const data = await resolveOperation(document.getData());

            if (destroyed || workerFailed || revision !== documentRevision) {
                return null;
            }

            return new (defaultView as Window & typeof globalThis).Blob([new Uint8Array(data)], {
                type: "application/pdf",
            });
        } catch (error) {
            if (!destroyed && !workerFailed && revision === documentRevision) {
                reportError("document-download-failed", "The PDF could not be prepared for download.", error);
            }

            return null;
        }
    }

    async function saveDocument(filename = "document.pdf"): Promise<boolean> {
        if (destroyed) return false;

        if (typeof filename !== "string" || !filename.trim()) {
            throw new TypeError(`createPdf: 'filename' must be a non-empty string.`);
        }

        if (workerFailed || status !== "ready" || downloading) {
            return false;
        }

        const revision = documentRevision;

        downloading = true;

        notify();

        let url: string | null = null;
        let link: HTMLAnchorElement | null = null;

        try {
            const blob = await createDownload();

            if (!blob || destroyed || workerFailed || revision !== documentRevision) {
                return false;
            }

            url = (defaultView as Window & typeof globalThis).URL.createObjectURL(blob);

            downloadUrls.set(url, null);

            const downloadUrl = url;

            // Keep the URL alive long enough for the browser to begin reading the file.
            downloadUrls.set(url, defaultView.setTimeout(
                function () {
                    revokeDownloadUrl(downloadUrl);
                },
                1000,
            ));

            link = ownerDocument.createElement("a");
            link.href = url;
            link.download = filename;
            link.hidden = true;

            ownerDocument.body.append(link);
            link.click();

            return true;
        } catch (error) {
            if (url) revokeDownloadUrl(url);

            if (!destroyed && !workerFailed && revision === documentRevision) {
                reportError("document-download-failed", "The PDF could not be downloaded. Please try again.", error);
            }

            return false;
        } finally {
            link?.remove();

            if (!destroyed && revision === documentRevision) {
                downloading = false;

                notify();
            }
        }
    }

    function resetText() {
        textRevision++;
        extracting = false;
        extractedText = null;
        textPageNumber = 0;
    }

    function revokeDownloadUrl(url: string) {
        const timer = downloadUrls.get(url);

        if (timer === undefined) return;

        downloadUrls.delete(url);

        if (timer !== null) defaultView.clearTimeout(timer);

        (defaultView as Window & typeof globalThis).URL.revokeObjectURL(url);
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): Promise<void> {
        if (destroyPromise) return destroyPromise;

        destroyed = true;
        downloading = false;

        resetText();
        rejectDestroyed(new Error(`The PDF engine has been destroyed.`));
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

        destroyPromise = clearDocument()
            .catch(function () {
            })
            .then(function () {
                pdfWorker?.destroy();

                pdfWorker = null;

                workerPort?.terminate();

                workerPort = null;

                revokeWorkerUrl();

                assets = {};
            });
        return destroyPromise;
    }

    function revokeWorkerUrl() {
        if (!workerObjectUrl) return;

        (defaultView as Window & typeof globalThis).URL.revokeObjectURL(workerObjectUrl);

        workerObjectUrl = null;
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        load: load,
        setNextPage: setNextPage,
        setPreviousPage: setPreviousPage,
        zoomIn: zoomIn,
        zoomOut: zoomOut,
        rotateClockwise: rotateClockwise,
        rotateCounterClockwise: rotateCounterClockwise,
        listKeyboardShortcuts: listKeyboardShortcuts,
        applyRender: applyRender,
        collectText: collectText,
        clearText: clearText,
        collectPageText: collectPageText,
        createDownload: createDownload,
        saveDocument: saveDocument,
        destroy: destroy,
    };
}

function isBlobSource(value: unknown): value is Blob {
    return !!value && typeof value === "object" && typeof (value as Blob).arrayBuffer === "function" && typeof (value as Blob).size === "number";
}

function isValidSource(value: unknown): value is PdfSource {
    if (typeof value === "string") {
        return value.trim().length > 0;
    }

    if (isBlobSource(value)) {
        return Number.isFinite(value.size) && value.size > 0;
    }

    if (ArrayBuffer.isView(value)) {
        return Object.prototype.toString.call(value) === "[object Uint8Array]" && value.byteLength > 0;
    }

    return Object.prototype.toString.call(value) === "[object ArrayBuffer]" && (value as ArrayBuffer).byteLength > 0;
}

function getSourceCopy(value: PdfSource): PdfSource {
    if (ArrayBuffer.isView(value)) {
        return new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice();
    }

    if (Object.prototype.toString.call(value) === "[object ArrayBuffer]") {
        return (value as ArrayBuffer).slice(0);
    }

    return value;
}

const configurationLayout = {
    source: {
        path: ["source"],
    },
    page: {
        path: ["page"],
    },
    zoom: {
        path: ["viewport", "zoom", "value"],
    },
    minZoom: {
        path: ["viewport", "zoom", "min"],
    },
    maxZoom: {
        path: ["viewport", "zoom", "max"],
    },
    zoomStep: {
        path: ["viewport", "zoom", "step"],
    },
    rotation: {
        path: ["viewport", "rotation"],
    },
    fit: {
        path: ["viewport", "fit"],
    },
    viewport: {
        path: ["viewport", "element"],
    },
    keyboardShortcutsEnabled: {
        path: ["shortcuts", "enabled"],
    },
    password: {
        path: ["request", "password"],
        optional: true,
    },
    httpHeaders: {
        path: ["request", "httpHeaders"],
        optional: true,
    },
    withCredentials: {
        path: ["request", "withCredentials"],
    },
    pixelRatio: {
        path: ["viewport", "rendering", "pixelRatio"],
        optional: true,
    },
    maxCanvasPixels: {
        path: ["viewport", "rendering", "maxCanvasPixels"],
    },
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;
