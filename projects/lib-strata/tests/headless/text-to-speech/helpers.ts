import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { createTextToSpeech } from "workspace-packages/ui-engines/text-to-speech";
import type { TextToSpeechConfig, TextToSpeechError, TextToSpeechState } from "workspace-packages/ui-engines/text-to-speech";

export class NativeTarget {
    listeners = new Map<string, Set<(event: any) => void>>();
    removed: Array<{
        name: string
        listener: (event: any) => void
    }> = [];

    addEventListener(name: string, listener: (event: any) => void) {
        if (!this.listeners.has(name)) {
            this.listeners.set(name, new Set());
        }

        this.listeners
            .get(name)!
            .add(listener);
    }

    removeEventListener(name: string, listener: (event: any) => void) {
        this.listeners
            .get(name)
            ?.delete(listener);
        this.removed.push({
            name: name,
            listener: listener,
        });
    }

    emit(name: string, values: Record<string, unknown> = {}) {
        const event = {
            type: name,
            target: this,
            ...values,
        };

        for (const listener of [...(this.listeners.get(name) ?? [])])
            listener(event);
    }

    listenerCount() {
        return [...this.listeners.values()].reduce(function (count, listeners) { return (count + listeners.size); }, 0);
    }
}

export function voice(overrides: Record<string, unknown> = {}) {
    return {
        voiceURI: "voice:en",
        name: "English",
        lang: "en-US",
        localService: true,
        default: true,
        ...overrides,
    };
}

export function createHost(initialVoices = [voice()]) {
    const calls: Array<{
        method: string
        utterance?: NativeUtterance
    }> = [];
    const utterances: NativeUtterance[] = [];
    const timers = new Map<number, {
        callback: () => void
        due: number
    }>();
    const hooks: Record<string, ((...args: any[]) => void) | undefined> = {};
    let currentTime = 0;
    let nextTimer = 1;
    let currentUtterance: NativeUtterance | null = null;

    class NativeUtterance extends NativeTarget {
        text: string;
        voice = null;
        lang = "";
        rate = 1;
        pitch = 1;
        volume = 1;

        constructor(text: string) {
            super();

            this.text = text;

            utterances.push(this);
            hooks.construct?.(this);
        }
    }
    const synthesis = Object.assign(new NativeTarget(), {
        voices: initialVoices,
        speaking: false,
        pending: false,
        paused: false,

        getVoices() {
            assert.equal(this, synthesis);
            calls.push({
                method: "getVoices",
            });
            hooks.getVoices?.();

            return this.voices;
        },

        speak(utterance: NativeUtterance) {
            assert.equal(this, synthesis);
            calls.push({
                method: "speak",
                utterance: utterance,
            });

            currentUtterance = utterance;
            synthesis.pending = true;

            hooks.speak?.(utterance);
        },

        pause() {
            assert.equal(this, synthesis);
            calls.push({
                method: "pause",
            });

            synthesis.paused = true;

            hooks.pause?.();
        },

        resume() {
            assert.equal(this, synthesis);
            calls.push({
                method: "resume",
            });

            synthesis.paused = false;

            hooks.resume?.();
        },

        cancel() {
            assert.equal(this, synthesis);
            calls.push({
                method: "cancel",
            });

            const previous = currentUtterance;

            currentUtterance = null;
            synthesis.pending = false;
            synthesis.speaking = false;

            hooks.cancel?.(previous);
        },
    });
    const window = Object.assign(new NativeTarget(), {
        speechSynthesis: synthesis,
        SpeechSynthesisUtterance: NativeUtterance,
        document: null as any,
        performance: {
            now: function () { return (currentTime); },
        },

        setTimeout(callback: () => void, delay: number) {
            assert.equal(this, window);

            const id = nextTimer++;

            timers.set(id, {
                callback: callback,
                due: currentTime + delay,
            });
            hooks.setTimeout?.(id);

            return id;
        },

        clearTimeout(id: number) {
            assert.equal(this, window);
            timers.delete(id);
            hooks.clearTimeout?.(id);
        },
    });
    const document = {
        defaultView: window,
    };

    window.document = document;
    const element = {
        nodeType: 1,
        ownerDocument: document,
        isConnected: false,
    };

    function event(name: string, values: Record<string, unknown> = {}, utterance = currentUtterance!) {
        assert.ok(utterance, "Expected a submitted native utterance");

        if (utterance === currentUtterance) {
            if (name === "start") {
                synthesis.pending = false;
                synthesis.speaking = true;
            }

            if (name === "end" || name === "error") {
                currentUtterance = null;
                synthesis.pending = false;
                synthesis.speaking = false;
            }
        }

        utterance.emit(name, values);
    }

    function advance(milliseconds: number, runTimers = true) {
        currentTime += milliseconds;

        if (!runTimers) {
            return;
        }

        for (const [id, timer] of [...timers]) {
            if (timer.due <= currentTime && timers.delete(id)) {
                timer.callback();
            }
        }
    }

    return {
        element: element,
        document: document,
        window: window,
        synthesis: synthesis,
        calls: calls,
        utterances: utterances,
        timers: timers,
        hooks: hooks,
        event: event,
        advance: advance,
    };
}

export function createFixture(t: TestContext, host = createHost(), config: TextToSpeechConfig = {}) {
    const changes: TextToSpeechState[] = [];
    const errors: TextToSpeechError[] = [];
    const boundaries = [];
    const engine = createTextToSpeech({
        element: host.element as unknown as HTMLElement,
        config: {
            ...config,
            events: {
                onChange: function (state) { return (changes.push(state)); },

                onError: function (error) { return (errors.push(error)); },

                onBoundary: function (boundary) { return (boundaries.push(boundary)); },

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
        boundaries: boundaries,
    };
}
