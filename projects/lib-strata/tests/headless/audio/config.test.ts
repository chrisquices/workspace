import { setConfigPath, configAt } from "../../shared/tests/config-path.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createAudio, formatTime } from "../index.ts";
import { createFixture, createHost, createTarget } from "./helpers.ts";

test(
    "audio defaults describe live media properties without an initial delivery",
    function (t) {
        const f = createFixture(t);

        assert.deepEqual(f.events, []);
        assert.deepEqual(f.engine.getState(), {
            config: f.engine.getState().config,
            source: "https://audio.test/song.mp3",
            sources: [
                {
                    src: "https://audio.test/song.mp3",
                    type: "",
                },
            ],
            paused: true,
            ended: false,
            playing: false,
            buffering: false,
            seeking: false,
            live: false,
            currentTime: 0,
            currentTimeFormatted: "0:00",
            duration: 120,
            durationFormatted: "2:00",
            bufferedRanges: [],
            remainingTime: 120,
            remainingTimeFormatted: "-2:00",
            volume: 1,
            volumeFormatted: "100%",
            muted: false,
            playbackRate: 1,
            loop: false,
            abLoopStart: 0,
            abLoopEnd: 0,
            abLoopStartFormatted: "0:00",
            abLoopEndFormatted: "0:00",
            abLoopReady: false,
            abLoopPhase: "idle",
            autoplay: false,
            autoplayAttempted: false,
            autoplayBlocked: false,
            keyboardShortcuts: true,
            persistSettings: false,
            pitchShift: {
                supported: false,
                enabled: false,
                active: false,
                semitones: 0,
            },
            watchProgress: {
                enabled: false,
                restored: false,
                savedTime: 0,
                savedTimeFormatted: "0:00",
                watchedPercent: 0,
            },
        });

        const inherited = createFixture(t, {}, createHost({
            audio: {
                loop: true,
            },
        }));

        assert.equal(inherited.engine.getState().loop, true);

        const configured = createFixture(t, {
            playback: {
                loop: {
                    enabled: true,
                },
            },
            shortcuts: {
                enabled: false,
            },
        });

        assert.equal(configured.audio.loop, true);
        assert.equal(configured.engine.getState().keyboardShortcuts, false);
    },
);
test(
    "audio config initializes native settings and observes native and action changes",
    function (t) {
        const f = createFixture(t, {
            playback: {
                volume: 0.4,
                muted: true,
                rate: 1.5,
                loop: {
                    enabled: true,
                },
            },
        });

        assert.equal(f.engine.config.playback.volume, 0.4);
        assert.equal(f.engine.config.playback.muted, true);
        assert.equal(f.engine.config.playback.rate, 1.5);
        assert.equal(f.engine.config.playback.loop.enabled, true);

        f.engine.config.playback.volume = 0.7;

        assert.equal(f.audio.volume, 0.7);
        assert.equal(f.engine.config.playback.muted, false);
        f.engine.toggleLoop();
        assert.equal(f.engine.config.playback.loop.enabled, false);
        f.engine.resetPlaybackRate();
        assert.equal(f.engine.config.playback.rate, 1);

        f.audio.volume = 0.2;

        f.audio.dispatch("volumechange");
        assert.equal(f.engine.config.playback.volume, 0.2);
        assert.equal("setVolume" in f.engine, false);
        assert.equal("setSources" in f.engine, false);
    },
);
test(
    "audio invalid config writes preserve applied values and watch progress dependencies",
    function (t) {
        const f = createFixture(t);
        const initial = f.engine.getState();

        for (const [key, value] of [
            ["playback.volume", 2],
            ["playback.muted", 1],
            ["playback.rate", 0],
            ["shortcuts.seekStep", 0],
            ["shortcuts.volumeStep", 2],
            ["watchProgress.saveInterval", -1],
            [
                "events.onChange",
                {},
            ],
            ["events.onError", 1],
        ]) {
            assert.throws(function () { setConfigPath(f.engine.config, key, value); }, TypeError);
            assert.deepEqual(f.engine.getState(), initial);
        }

        assert.throws(function () { f.engine.config.watchProgress.enabled = true; }, /audioId/);

        f.engine.config.audioId = "episode";
        f.engine.config.watchProgress.enabled = true;

        assert.equal(f.engine.getState().watchProgress.enabled, true);
        assert.throws(function () { f.engine.config.audioId = ""; }, /non-empty string/);
        assert.equal(f.engine.config.audioId, "episode");

        f.engine.config.watchProgress.enabled = false;
        f.engine.config.audioId = undefined;

        assert.equal(f.engine.config.audioId, undefined);
    },
);
test(
    "audio nested source and metadata writes apply atomically without exposing caller objects",
    function (t) {
        const sources = [
            {
                src: "first.mp3",
            },
        ];
        const metadata = {
            title: "Episode",
            artwork: [
                {
                    src: "first.png",
                },
            ],
        };
        const f = createFixture(t, {
            sources: sources,
            mediaSession: metadata,
        }, createHost({
            mediaSession: true,
        }));

        sources[0].src = "outside.mp3";
        metadata.artwork[0].src = "outside.png";

        assert.equal(f.engine.config.sources[0].src, "first.mp3");
        assert.equal(f.engine.config.mediaSession.artwork[0].src, "first.png");
        f.engine.config.sources.push({
            src: "second.ogg",
            type: "audio/ogg",
        });
        assert.equal(f.children.length, 2);
        assert.throws(function () { f.engine.config.sources[0].src = ""; }, /non-empty src/);
        assert.throws(function () { f.engine.config.sources.length = 4; }, /each source/);
        assert.equal(f.engine.config.sources.length, 2);
        assert.equal(f.engine.config.sources[0].src, "first.mp3");

        f.engine.config.mediaSession.artwork[0].src = "second.png";

        assert.equal(f.mediaSession.metadata.artwork[0].src, "second.png");
    },
);
test(
    "audio keyboard targets can be replaced and failed registrations restore the previous target",
    function (t) {
        const host = createHost();
        const f = createFixture(t, {}, host);

        f.engine.config.playerContainer = host.container;

        assert.equal(f.audio.dispatch("keydown", {
            key: "ArrowRight",
        }).defaultPrevented, false);
        assert.equal(host.container.dispatch("keydown", {
            key: "ArrowRight",
        }).defaultPrevented, true);
        assert.equal(f.audio.currentTime, 5);

        const broken = Object.assign(createTarget(), {
            addEventListener() { throw new Error("registration"); },
        });

        assert.throws(function () { f.engine.config.playerContainer = broken; }, /registration/);
        assert.equal(f.engine.config.playerContainer, host.container);

        f.engine.config.shortcuts.seekStep = 9;

        host.container.dispatch("keydown", {
            key: "ArrowRight",
        });
        assert.equal(f.audio.currentTime, 14);
        assert.equal(f.engine.listKeyboardShortcuts()[1].message, "Seek backward 9 seconds");
        f.engine.destroy();
        assert.equal(host.container.handlers.get("keydown").size, 0);
    },
);
test(
    "audio callbacks can be replaced and throwing callbacks stay isolated",
    function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const f = createFixture(t);
        const changes = [];
        const failures = [];

        f.engine.config.events.onChange = function (state) {
            changes.push(state.currentTime);

            throw new Error("consumer");
        };
        f.engine.config.events.onError = function (error) {
            failures.push(error.id);

            throw new Error("consumer");
        };

        f.engine.seek(12);
        f.audio.dispatch("error");
        assert.deepEqual(changes, [12]);
        assert.deepEqual(failures, ["media-error"]);
        assert.equal(logged.mock.callCount(), 2);

        f.engine.config.events.onChange = undefined;
        f.engine.config.events.onError = undefined;

        f.engine.seek(18);
        assert.deepEqual(changes, [12]);
        assert.deepEqual(f.events, []);
    },
);
test(
    "audio validates media capabilities, config types, and numeric boundaries before setup",
    function () {
        for (const audio of [
            null,
            {},
            {
                addEventListener() { },

                play() { },
            },
            {
                addEventListener() { },

                pause() { },
            },
        ]) {
            assert.throws(
                function () {
                    return (createAudio({
                        element: audio,
                        config: {},
                    }));
                },
                /createAudio: 'element' must be a media element/,
            );
        }

        const invalid = [
            ["events.onChange", 1],
            [
                "events.onError",
                {},
            ],
            ["audioId", 12],
            [
                "playerContainer",
                {},
            ],
            ...["playback.autoplay.enabled", "playback.loop.enabled", "shortcuts.enabled", "pitch.enabled", "watchProgress.enabled", "persistSettings.enabled", "playback.muted"].map(function (key) { return ([key, "true"]); }),
            ...[-1, 1.1, NaN, Infinity, "0.5"].map(function (value) { return (["playback.volume", value]); }),
            ...[0, 2.1, NaN, Infinity, "1.5"].map(function (value) { return (["playback.rate", value]); }),
            ...[NaN, Infinity, "3"].map(function (value) { return (["pitch.semitones", value]); }),
            ...[0, -1, NaN, Infinity, "5"].map(function (value) { return (["shortcuts.seekStep", value]); }),
            ...[0, -1, 1.1, NaN, Infinity, "0.1"].map(function (value) { return (["shortcuts.volumeStep", value]); }),
            ...[-1, NaN, Infinity, "100"].map(function (value) { return (["watchProgress.saveInterval", value]); }),
        ];

        for (const [key, value] of invalid) {
            const host = createHost();

            assert.throws(
                function () {
                    return (createAudio({
                        element: host.audio,
                        config: configAt(key, value),
                    }));
                },
                {
                    name: "TypeError",
                    message: new RegExp(`^${key} must `),
                },
                `${key}: ${value}`,
            );
            assert.equal(host.audio.registrations.length, 0);
        }

        for (const audioId of [undefined, "", " "]) {
            assert.throws(
                function () {
                    return (createAudio({
                        element: createHost().audio,
                        config: {
                            watchProgress: {
                                enabled: true,
                            },
                            audioId: audioId,
                        },
                    }));
                },
                /non-empty string/,
            );
        }
    },
);
test(
    "audio validates source and metadata structures through constructor and live config",
    function (t) {
        const f = createFixture(t);

        for (const value of [
            null,
            {},
            [null],
            ["song"],
            [
                {},
            ],
            [
                {
                    src: "",
                },
            ],
            [
                {
                    src: 1,
                },
            ],
            [
                {
                    src: "song",
                    type: 1,
                },
            ],
        ]) {
            const message = Array.isArray(value) ? /^createAudio: each source/ : /^sources must be an array\./;

            assert.throws(
                function () {
                    return (createAudio({
                        element: createHost().audio,
                        config: {
                            sources: value,
                        },
                    }));
                },
                {
                    name: "TypeError",
                    message: message,
                },
            );
            assert.throws(function () { return ((f.engine.config.sources = value)); }, /createAudio:/);
        }

        const metadata = [
            false,
            [],
            "title",
            ...["title", "artist", "album"].map(function (key) { return ((configAt(key, 1))); }),
            {
                artwork: {},
            },
            {
                artwork: [null],
            },
            {
                artwork: [
                    [],
                ],
            },
            {
                artwork: [
                    {},
                ],
            },
            {
                artwork: [
                    {
                        src: "",
                    },
                ],
            },
            {
                artwork: [
                    {
                        src: "cover",
                        sizes: 1,
                    },
                ],
            },
            {
                artwork: [
                    {
                        src: "cover",
                        type: 1,
                    },
                ],
            },
        ];

        for (const value of metadata) {
            const message = typeof value !== "object" || Array.isArray(value) ? /^mediaSession must be a metadata object\./ : /^createAudio: mediaSession/;

            assert.throws(
                function () {
                    return (createAudio({
                        element: createHost().audio,
                        config: {
                            mediaSession: value,
                        },
                    }));
                },
                {
                    name: "TypeError",
                    message: message,
                },
            );
            assert.throws(function () { return ((f.engine.config.mediaSession = value)); }, /createAudio:/);
        }

        f.engine.config.mediaSession = null;
        f.engine.config.mediaSession = {
            title: "",
            artwork: [
                {
                    src: "cover",
                    type: "",
                    sizes: "",
                },
            ],
        };
    },
);
test(
    "audio maps media errors to stable ids and isolates error consumers",
    async function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const f = createFixture(t, {
            events: {
                onError() { throw new Error("consumer"); },
            },
        });

        for (const [code, id] of [
            [1, "loading-aborted"],
            [2, "network-error"],
            [3, "decode-error"],
            [4, "unsupported-source"],
            [99, "media-error"],
        ]) {
            f.audio.error = {
                code: code,
            };

            f.audio.dispatch("error");
            assert.equal(f.errors.at(-1).id, id);
            assert.equal(f.errors.at(-1).metadata, null);
            assert.equal(typeof f.errors.at(-1).message, "string");
        }

        f.audio.error = null;

        f.audio.dispatch("error");

        for (const [name, id] of [
            ["NotAllowedError", "playback-blocked"],
            ["Error", "playback-failed"],
        ]) {
            f.audio.playHook = function () {
                return (Promise.reject({
                    name: name,
                }));
            };

            assert.equal(await f.engine.play(), false);
            assert.equal(f.errors.at(-1).id, id);
        }

        const count = f.errors.length;

        f.audio.playHook = function () {
            return (Promise.reject({
                name: "AbortError",
            }));
        };

        assert.equal(await f.engine.play(), false);
        assert.equal(f.errors.length, count);
        assert.equal(logged.mock.callCount(), count);
    },
);
test(
    "audio formatting, unknown duration, and live streams retain existing semantics",
    function (t) {
        for (const [input, expected] of [
            [0, "0:00"],
            [65.9, "1:05"],
            [3600, "60:00"],
            [-5, "0:00"],
            [NaN, "0:00"],
            [Infinity, "0:00"],
        ]) {
            assert.equal(formatTime(input), expected);
        }

        const f = createFixture(t, {}, createHost({
            audio: {
                duration: Infinity,
                currentTime: 25,
            },
        }));

        assert.equal(f.engine.getState().live, true);
        assert.equal(f.engine.getState().duration, 0);
        assert.equal(f.engine.getSeekTimeAtPercent(60), 25);
        assert.equal(f.engine.seekToPercent(90), false);

        f.audio.duration = NaN;
        f.audio.currentTime = NaN;

        assert.equal(f.engine.getState().currentTime, 0);
        assert.equal(f.engine.getState().remainingTime, 0);
    },
);
