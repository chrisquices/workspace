import { createVideo } from "workspace-packages/ui-engines/video";

export function createDeferred() {
    let resolve;
    let reject;
    const promise = new Promise(function (yes, no) {
        resolve = yes;
        reject = no;
    });

    return {
        promise: promise,
        resolve: resolve,
        reject: reject,
    };
}

export async function settle() {
    for (let index = 0; index < 12; index++)
        await Promise.resolve();
}

export function createTarget() {
    const handlers = new Map();
    const registrations = [];
    const removals = [];

    return Object.assign(new EventTarget(), {
        handlers: handlers,
        registrations: registrations,
        removals: removals,

        addEventListener(type, handler, options) {
            registrations.push({
                type: type,
                handler: handler,
                options: options,
            });

            if (!handlers.has(type)) {
                handlers.set(type, new Set());
            }

            handlers
                .get(type)
                .add(handler);
        },

        removeEventListener(type, handler, options) {
            removals.push({
                type: type,
                handler: handler,
                options: options,
            });
            handlers
                .get(type)
                ?.delete(handler);
        },

        dispatch(type, details = {}) {
            const event = {
                type: type,
                target: this,
                button: 0,
                defaultPrevented: false,

                preventDefault() { this.defaultPrevented = true; },

                ...details,
            };

            for (const handler of [...(handlers.get(type) || [])])
                handler(event);

            return event;
        },
    });
}

export function createClock(t) {
    let now = 1000;
    let next = 0;
    const timers = new Map();
    const cleared = [];

    t.mock.method(Date, "now", function () { return (now); });
    t.mock.method(
        globalThis,
        "setTimeout",
        function (callback, delay) {
            const id = ++next;

            timers.set(id, {
                callback: callback,
                due: now + delay,
            });

            return id;
        },
    );
    t.mock.method(
        globalThis,
        "clearTimeout",
        function (id) {
            cleared.push(id);
            timers.delete(id);
        },
    );

    return {
        timers: timers,
        cleared: cleared,

        setTime(time) {
            now = time;

            for (const [id, timer] of [...timers]) {
                if (timer.due <= now) {
                    timers.delete(id);
                    timer.callback();
                }
            }
        },
    };
}

export function createHost(options = {}) {
    const values = new Map(Object.entries(options.storage || {}));
    const storage = {
        values: values,
        reads: [],
        writes: [],
        removals: [],
        failGet: false,
        failSet: false,
        failRemove: false,

        getItem(key) {
            this.reads.push(key);

            if (this.failGet) {
                throw new Error("storage get");
            }

            return values.get(key) ?? null;
        },

        setItem(key, value) {
            if (this.failSet) {
                throw new Error("storage set");
            }

            this.writes.push({
                key: key,
                value: value,
            });
            values.set(key, value);
        },

        removeItem(key) {
            if (this.failRemove) {
                throw new Error("storage remove");
            }

            this.removals.push(key);
            values.delete(key);
        },
    };
    const mediaSession = {
        metadata: null,
        playbackState: "none",
        handlers: new Map(),
        actions: [],
        positions: [],

        setActionHandler(action, handler) {
            this.actions.push({
                action: action,
                handler: handler,
            });
            this.handlers.set(action, handler);
        },

        setPositionState(position) {
            this.positions.push({
                ...position,
            });
        },
    };
    const fetches = [];
    const defaultView = {
        localStorage: storage,
        navigator: options.mediaSession ? { mediaSession: mediaSession } : {},

        fetch(url, options) {
            const pending = createDeferred();

            fetches.push({
                url: url,
                options: options,
                ...pending,
            });

            return pending.promise;
        },
    };

    if (options.metadataConstructor) {
        defaultView.MediaMetadata = function (metadata) { Object.assign(this, metadata); };
    }

    const children = [];
    const created = [];
    const ownerDocument = Object.assign(createTarget(), {
        baseURI: "https://video.test/player/",
        defaultView: defaultView,
        fullscreenElement: null,
        webkitFullscreenElement: null,
        pictureInPictureElement: null,
        pictureInPictureEnabled: false,

        createElement(tag) {
            const element = Object.assign(createTarget(), {
                tagName: tag.toUpperCase(),
                ownerDocument: ownerDocument,
                parentNode: null,
                src: "",
                type: "",

                remove() { this.parentNode?.removeChild(this); },
            });

            if (tag === "track") {
                Object.assign(element, {
                    kind: "subtitles",
                    srclang: "",
                    label: "",
                    default: false,
                    readyState: 0,
                    track: {
                        mode: "disabled",
                    },
                });
            }

            created.push(element);

            return element;
        },
    });
    let ranges = options.ranges || [];
    const video = Object.assign(createTarget(), {
        ownerDocument: ownerDocument,
        tagName: "VIDEO",
        src: "https://video.test/movie.mp4",
        currentSrc: "",
        paused: true,
        ended: false,
        seeking: false,
        duration: 120,
        currentTime: 0,
        volume: 1,
        muted: false,
        playbackRate: 1,
        loop: false,
        error: null,
        videoWidth: 1920,
        videoHeight: 1080,
        poster: "",
        playsInline: false,
        disablePictureInPicture: false,
        loadCalls: 0,
        playCalls: 0,
        pauseCalls: 0,
        fastSeeks: [],
        playHook: null,
        pauseHook: null,
        buffered: {
            get length() { return ranges.length; },

            start(index) { return ranges[index][0]; },

            end(index) { return ranges[index][1]; },
        },

        setRanges(next) { ranges = next; },

        querySelectorAll(selector) { return children.filter(function (child) { return (child.tagName === selector.toUpperCase()); }); },

        querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },

        appendChild(child) {
            child.parentNode = this;

            children.push(child);

            return child;
        },

        insertBefore(child, anchor) {
            child.parentNode = this;
            const index = children.indexOf(anchor);

            children.splice(index < 0 ? children.length : index, 0, child);

            return child;
        },

        removeChild(child) {
            const index = children.indexOf(child);

            if (index >= 0) {
                children.splice(index, 1);
            }

            child.parentNode = null;
            return child;
        },

        removeAttribute(name) {
            if (name === "src" || name === "poster") {
                this[name] = "";
            }
        },

        getBoundingClientRect() {
            return {
                left: 10,
                width: 300,
            };
        },

        load() {
            this.loadCalls++;
            this.paused = true;
            this.ended = false;
            this.currentTime = 0;
            this.playbackRate = 1;
            this.currentSrc = this.src || this.querySelector("source")?.src || "";
        },

        play() {
            this.playCalls++;

            if (this.playHook) {
                return this.playHook();
            }

            this.paused = false;
            this.ended = false;
            return Promise.resolve();
        },

        pause() {
            this.pauseCalls++;
            this.paused = true;

            this.pauseHook?.();
        },

        fastSeek(time) {
            this.fastSeeks.push(time);

            this.currentTime = time;
        },

        ...options.video,
    });
    const container = Object.assign(createTarget(), {
        ownerDocument: ownerDocument,
        tagName: "DIV",

        getBoundingClientRect() {
            return {
                left: 10,
                width: 300,
            };
        },
    });

    return {
        video: video,
        container: container,
        ownerDocument: ownerDocument,
        defaultView: defaultView,
        mediaSession: mediaSession,
        storage: storage,
        children: children,
        created: created,
        fetches: fetches,
    };
}

export function createFixture(t, options = {}, host = createHost()) {
    const events = [];
    const errors = [];
    const { events: callbacks = {}, ...config } = options;
    const { onChange, onError } = callbacks;
    const engine = createVideo({
        element: host.video,
        config: {
            ...config,
            events: {
                ...callbacks,

                onChange(state) {
                    events.push(state);
                    onChange?.(state);
                },

                onError(error) {
                    errors.push(error);
                    onError?.(error);
                },
            },
        },
    });

    t.after(function () { return (engine.destroy()); });

    return {
        ...host,
        engine: engine,
        events: events,
        errors: errors,
    };
}

export function applyPresentation(host, variant = "standard") {
    const { video, container, ownerDocument } = host;
    const calls = [];
    const targets = [video, container];

    if (variant === "standard" || variant === "webkit") {
        const method = variant === "standard" ? "requestFullscreen" : "webkitRequestFullscreen";
        const property = variant === "standard" ? "fullscreenElement" : "webkitFullscreenElement";

        for (const target of targets)
            target[method] = async function () {
                calls.push("enter-fullscreen");

                ownerDocument[property] = target;
            };

        ownerDocument[variant === "standard" ? "exitFullscreen" : "webkitExitFullscreen"] = async function () {
            calls.push("exit-fullscreen");

            ownerDocument[property] = null;
        };
    } else {
        video.webkitEnterFullscreen = function () {
            calls.push("enter-fullscreen");

            video.webkitDisplayingFullscreen = true;
        };
        video.webkitExitFullscreen = function () {
            calls.push("exit-fullscreen");

            video.webkitDisplayingFullscreen = false;
        };
    }

    ownerDocument.pictureInPictureEnabled = true;
    video.requestPictureInPicture = async function () {
        calls.push("enter-pip");

        ownerDocument.pictureInPictureElement = video;
    };
    ownerDocument.exitPictureInPicture = async function () {
        calls.push("exit-pip");

        ownerDocument.pictureInPictureElement = null;
    };
    return calls;
}
