import assert from "node:assert/strict";
import { test } from "node:test";
import { createAudioContext, createDeferred, createFixture, createHost, settle } from "./helpers.ts";

test(
    "audio disabling pitch during worklet setup keeps later completion neutral",
    async function (t) {
        const ready = createDeferred();
        const host = createHost();
        const webAudio = createAudioContext(t, host, {
            modulePromise: ready.promise,
        });
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, host);

        f.engine.config.pitch.semitones = 4;

        await settle();

        f.engine.config.pitch.enabled = false;
        f.engine.config.playback.volume = 0.3;

        assert.equal(f.audio.volume, 0.3);
        ready.resolve();
        await settle();
        assert.equal(f.engine.getState().pitchShift.active, false);
        assert.equal(f.engine.config.pitch.semitones, 4);

        f.engine.config.pitch.enabled = true;

        await settle();
        assert.equal(f.engine.getState().pitchShift.semitones, 4);
        assert.equal(f.engine.getState().pitchShift.active, true);

        f.engine.config.pitch.semitones = 3;

        await settle();
        assert.equal(f.engine.config.pitch.semitones, 3);
        assert.equal(f.engine.getState().pitchShift.active, true);
        assert.equal(webAudio.contexts[0].taps, 1);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "audio pitch stays native while disabled or zero and reports missing browser support",
    async function (t) {
        const host = createHost();
        const webAudio = createAudioContext(t, host);
        const disabled = createFixture(t, {}, host);

        disabled.engine.config.pitch.semitones = 3;

        await settle();
        assert.deepEqual(webAudio.contexts, []);

        const unsupported = createFixture(t, {
            pitch: {
                enabled: true,
            },
        });

        unsupported.engine.config.pitch.semitones = 2;

        await settle();
        assert.equal(unsupported.errors[0].id, "pitch-shift-unavailable");

        const enabled = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, host);

        assert.equal(enabled.audio.preservesPitch, true);
        assert.equal(enabled.audio.webkitPreservesPitch, true);
        assert.equal(enabled.audio.mozPreservesPitch, true);

        enabled.engine.config.pitch.semitones = 0;

        await settle();
        assert.deepEqual(webAudio.contexts, []);

        for (const value of [NaN, Infinity, "bad"])
            assert.throws(function () { enabled.engine.config.pitch.semitones = value; }, /finite number/);
    },
);
test(
    "audio pitch lazily taps once, clamps shifts, shares builds and keeps playback rate independent",
    async function (t) {
        const host = createHost();
        const webAudio = createAudioContext(t, host);
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, host);

        f.engine.config.playback.rate = 1.5;
        f.engine.config.pitch.semitones = 3;
        f.engine.config.pitch.semitones = 6;

        await settle();
        assert.equal(webAudio.contexts.length, 1);
        assert.equal(webAudio.contexts[0].taps, 1);
        assert.equal(webAudio.nodes.length, 1);
        assert.equal(f.engine.getState().pitchShift.semitones, 6);
        assert.equal(f.engine.getState().pitchShift.active, true);
        assert.equal(f.audio.playbackRate, 1.5);
        assert.equal(webAudio.contexts[0].resumes, 1);
        assert.deepEqual(webAudio.contexts[0].source.connections, [webAudio.nodes[0]]);
        assert.deepEqual(webAudio.nodes[0].connections, [webAudio.contexts[0].destination]);

        const count = f.events.length;

        f.engine.config.pitch.semitones = 6;

        await settle();
        assert.equal(f.events.length, count);

        f.engine.config.pitch.semitones = 99;

        await settle();
        assert.equal(f.engine.getState().pitchShift.semitones, 12);

        f.engine.config.pitch.semitones = -99;

        await settle();
        assert.equal(f.engine.getState().pitchShift.semitones, -12);

        f.engine.config.pitch.semitones = 0;

        await settle();
        assert.equal(f.engine.getState().pitchShift.active, false);
        assert.equal(webAudio.contexts[0].taps, 1);
        assert.ok(webAudio.nodes[0].schedules.length >= 4);
    },
);
test(
    "audio pitch protects cross-origin media before tapping while accepting CORS and data sources",
    async function (t) {
        const host = createHost({
            audio: {
                src: "https://elsewhere.test/song.mp3",
            },
        });
        const webAudio = createAudioContext(t, host);
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, host);

        f.engine.config.pitch.semitones = 2;

        await settle();
        assert.equal(f.errors.at(-1).id, "pitch-shift-cross-origin");
        assert.equal(f.engine.getState().pitchShift.semitones, 2);
        assert.equal(webAudio.contexts[0].taps, 0);
        assert.deepEqual(f.events.map(function (state) { return (state.config.pitch.semitones); }), [2]);

        f.audio.crossOrigin = "anonymous";
        f.engine.config.pitch.enabled = false;
        f.engine.config.pitch.enabled = true;

        await settle();
        assert.equal(webAudio.contexts[0].taps, 1);

        const dataHost = createHost({
            audio: {
                src: "data:audio/mpeg;base64,AAAA",
            },
        });
        const dataAudio = createAudioContext(t, dataHost, {
            webkit: true,
        });
        const data = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, dataHost);

        data.engine.config.pitch.semitones = -2;

        await settle();
        assert.equal(dataAudio.contexts[0].taps, 1);
    },
);
test(
    "audio pitch context and source-tap failures retain requested shift with inactive processing",
    async function (t) {
        for (const [options, id] of [
            [
                {
                    failConstructor: true,
                },
                "pitch-shift-unavailable",
            ],
            [
                {
                    failTap: true,
                },
                "pitch-shift-source-tap-failed",
            ],
        ]) {
            const host = createHost();

            createAudioContext(t, host, options);

            const f = createFixture(t, {
                pitch: {
                    enabled: true,
                },
            }, host);

            f.engine.config.pitch.semitones = 5;

            await settle();
            assert.equal(f.errors.at(-1).id, id);
            assert.deepEqual(f.engine.getState().pitchShift, {
                supported: true,
                enabled: true,
                active: false,
                semitones: 5,
            });
            assert.deepEqual(f.events.map(function (state) { return (state.config.pitch.semitones); }), [5]);
        }
    },
);
test(
    "audio failed worklet builds keep an audible fallback and successful retry replaces the dry route",
    async function (t) {
        const host = createHost();
        const webAudio = createAudioContext(t, host, {
            failWorklet: true,
        });
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, host);

        f.engine.config.pitch.semitones = 3;

        await settle();
        assert.equal(f.errors.at(-1).id, "pitch-shift-worklet-failed");

        const context = webAudio.contexts[0];

        assert.deepEqual(context.source.connections, [context.destination]);
        assert.equal(f.engine.getState().pitchShift.semitones, 3);
        webAudio.setWorkletFailure(false);

        f.engine.config.pitch.semitones = 4;

        await settle();
        assert.equal(context.taps, 1);
        assert.deepEqual(context.source.connections, [webAudio.nodes[0]]);
        assert.equal(context.source.disconnects, 1);
        assert.equal(f.engine.getState().pitchShift.active, true);
    },
);
test(
    "audio pitch restores saved settings and resumes suspended contexts on play gestures",
    async function (t) {
        const host = createHost({
            storage: {
                'audio-settings': JSON.stringify({
                    pitchSemitones: 4,
                    volume: 0.6,
                    playbackRate: 1.25,
                }),
            },
        });
        const webAudio = createAudioContext(t, host, {
            failResume: true,
        });
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
            persistSettings: {
                enabled: true,
            },
        }, host);

        await settle();
        assert.equal(f.engine.getState().pitchShift.semitones, 4);
        assert.equal(f.engine.getState().pitchShift.active, true);
        assert.equal(f.audio.volume, 0.6);
        assert.equal(f.audio.playbackRate, 1.25);
        assert.equal(JSON.parse(f.storage.values.get("audio-settings")).pitchSemitones, 4);

        const context = webAudio.contexts[0];

        assert.equal(context.resumes, 1);
        f.audio.dispatch("play");
        await settle();
        assert.equal(context.resumes, 2);

        f.engine.config.pitch.semitones = 0;

        await settle();
        assert.equal(context.resumes, 3);

        f.engine.config.sources = [
            {
                src: "next.mp3",
            },
        ];

        assert.equal(f.audio.preservesPitch, true);
        assert.equal(f.audio.playbackRate, 1.25);
    },
);
test(
    "audio pitch zero during a pending build publishes each requested change without duplicate completion",
    async function (t) {
        const host = createHost();
        const webAudio = createAudioContext(t, host);
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, host);

        f.engine.config.pitch.semitones = 4;
        f.engine.config.pitch.semitones = 0;

        await settle();
        await settle();
        assert.equal(f.engine.getState().pitchShift.semitones, 0);
        assert.equal(f.engine.getState().pitchShift.active, false);
        assert.deepEqual(f.events.map(function (state) { return (state.config.pitch.semitones); }), [4, 0]);
        assert.equal(webAudio.contexts[0].taps, 1);
    },
);
test(
    "audio pitch tears down graphs once and releases nodes whose readiness arrives after destruction",
    async function (t) {
        for (const waitUntilReady of [false, true]) {
            const host = createHost();
            const webAudio = createAudioContext(t, host);
            const f = createFixture(t, {
                pitch: {
                    enabled: true,
                },
            }, host);

            f.engine.config.pitch.semitones = 4;

            if (waitUntilReady) {
                await settle();
            }

            const count = f.events.length;

            f.engine.destroy();
            await settle();
            assert.equal(webAudio.contexts[0].closes, 1);
            assert.equal(webAudio.contexts[0].source.connections.length, 0);
            assert.equal(webAudio.nodes[0].disconnects, 1);
            assert.equal(webAudio.nodes[0].connections.length, 0);
            assert.equal(f.engine.getState().pitchShift.active, false);
            assert.equal(f.events.length, count);
            f.engine.destroy();
            assert.equal(webAudio.contexts[0].closes, 1);
            assert.equal(webAudio.nodes[0].disconnects, 1);
        }
    },
);
test(
    "audio destroyed pending worklet registration suppresses late failures",
    async function (t) {
        const registration = createDeferred();
        const host = createHost();
        const webAudio = createAudioContext(t, host, {
            failWorklet: true,
            modulePromise: registration.promise,
        });
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
        }, host);

        f.engine.config.pitch.semitones = 4;

        await settle();
        f.engine.destroy();
        registration.reject(new Error("late module failure"));
        await settle();
        assert.deepEqual(f.errors, []);
        assert.deepEqual(f.events.map(function (state) { return (state.config.pitch.semitones); }), [4]);
        assert.equal(webAudio.contexts[0].closes, 1);
    },
);
test(
    "audio pitch error-consumer retry retains ownership of its newer graph and requested shift",
    async function (t) {
        const host = createHost({
            audio: {
                src: "https://elsewhere.test/song.mp3",
            },
        });
        const webAudio = createAudioContext(t, host);
        const f = createFixture(t, {
            pitch: {
                enabled: true,
            },
            events: {
                onError(error) {
                    if (error.id !== "pitch-shift-cross-origin") {
                        return;
                    }

                    host.audio.crossOrigin = "anonymous";
                    f.engine.config.pitch.semitones = 4;
                },
            },
        }, host);

        f.engine.config.pitch.semitones = 3;

        await settle();
        await settle();
        assert.equal(f.engine.getState().pitchShift.semitones, 4);
        assert.equal(f.engine.getState().pitchShift.active, true);
        assert.equal(webAudio.contexts[0].taps, 1);
        assert.deepEqual(f.events.map(function (state) { return ([state.config.pitch.semitones, state.pitchShift.active]); }), [
            [4, false],
            [4, true],
        ]);
    },
);
