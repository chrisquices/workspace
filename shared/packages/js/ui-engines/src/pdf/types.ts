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
    page?: number;
    zoom?: number;
    minZoom?: number;
    maxZoom?: number;
    zoomStep?: number;
    rotation?: number;
    fit?: PdfFit;
    viewport?: HTMLElement | null;
    keyboardShortcutsEnabled?: boolean;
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

export interface PdfReactiveConfig extends Required<Omit<PdfConfig, 'password' | 'httpHeaders' | 'pixelRatio' | 'onChange' | 'onError'>> {
    password: PdfConfig['password'];
    httpHeaders: PdfConfig['httpHeaders'];
    pixelRatio: PdfConfig['pixelRatio'];
    onChange: PdfConfig['onChange'];
    onError: PdfConfig['onError'];
}

export type PdfOptions = {
    element: HTMLCanvasElement;
    config: PdfConfig;
};

export type PdfEngine = {
    readonly config: PdfReactiveConfig;
    getState: () => PdfState;
    subscribe: (listener: (state: PdfState) => void) => () => void;

    /** Waits for automatic loading, or retries the same source after a load failure. */
    load: () => Promise<boolean>;
    setNextPage: () => boolean;
    setPreviousPage: () => boolean;
    zoomIn: () => boolean;
    zoomOut: () => boolean;
    rotateClockwise: () => boolean;
    rotateCounterClockwise: () => boolean;
    listKeyboardShortcuts: () => Array<{id: string; keys: string[]; message: string}>;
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
export type PdfViewport = {width: number; height: number};

export type PdfRenderTask = {promise: Promise<void>; cancel: () => void};

export type PdfPage = {
    rotate: number;
    getViewport: (options: {scale: number; rotation: number}) => PdfViewport;
    render: (options: {canvas: HTMLCanvasElement; viewport: PdfViewport; transform?: number[]}) => PdfRenderTask;
    getTextContent: () => Promise<{items: Array<{str?: string; hasEOL?: boolean}>}>;
};

export type PdfDocument = {
    numPages: number;
    getPage: (pageNumber: number) => Promise<PdfPage>;
    getData: () => Promise<Uint8Array>;
};

export type PdfLoadingTask = {
    promise: Promise<PdfDocument>;
    onPassword: ((updatePassword: (password: string) => void, reason: number) => void) | null;
    onProgress: ((progress: {loaded: number; total?: number}) => void) | null;
    destroy: () => Promise<void>;
};

export type PdfWorker = {destroy: () => void};

export type PdfLibrary = {
    getDocument: (options: Record<string, unknown>) => PdfLoadingTask;
    PDFWorker: new (options: {port: Worker}) => PdfWorker;
    PasswordResponses: {INCORRECT_PASSWORD: number};
};
