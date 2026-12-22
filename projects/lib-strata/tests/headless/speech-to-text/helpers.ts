import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { createSpeechToText } from "workspace-packages/ui-engines/speech-to-text";
import type { SpeechToTextConfig, SpeechToTextError, SpeechToTextState } from "workspace-packages/ui-engines/speech-to-text";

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
        const event = Object.defineProperties({
            type: name,
            target: this,
        }, Object.getOwnPropertyDescriptors(values));

        for (const listener of [...(this.listeners.get(name) ?? [])])
            listener(event);
    }

    listenerCount() {
        return [...this.listeners.values()].reduce(function (count, listeners) { return (count + listeners.size); }, 0);
    }
}

export function result(transcript: string, isFinal = false, confidence = 0.8, alternatives: Array<{
    transcript: string
    confidence: number
}> = []) {
    return Object.assign([
        {
            transcript: transcript,
            confidence: confidence,
        },
        ...alternatives,
    ], {
        isFinal: isFinal,
    });
}

export function createHost() {
    const calls: Array<{
        method: string
        native: NativeRecognition
    }> = [];
    const recognizers: NativeRecognition[] = [];
    const hooks: Record<string, ((...args: any[]) => void) | undefined> = {};

    class NativeRecognition extends NativeTarget {
        lang = "";
        continuous = false;
        interimResults = false;
        maxAlternatives = 0;

        constructor() {
            super();
            recognizers.push(this);
            calls.push({
                method: "construct",
                native: this,
            });
            hooks.construct?.(this);
        }

        start() {
            assert.ok(recognizers.includes(this));
            calls.push({
                method: "start",
                native: this,
            });
            hooks.start?.(this);
        }

        stop() {
            assert.ok(recognizers.includes(this));
            calls.push({
                method: "stop",
                native: this,
            });
            hooks.stop?.(this);
        }

        abort() {
            assert.ok(recognizers.includes(this));
            calls.push({
                method: "abort",
                native: this,
            });
            hooks.abort?.(this);
        }
    }
    const window = Object.assign(new NativeTarget(), {
        SpeechRecognition: NativeRecognition,
        webkitSpeechRecognition: undefined as typeof NativeRecognition | undefined,
        document: null as any,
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

    function event(name: string, values: Record<string, unknown> = {}, native = recognizers.at(-1)!) {
        assert.ok(native, "Expected a constructed native recognizer");
        native.emit(name, values);
    }

    return {
        window: window,
        document: document,
        element: element,
        calls: calls,
        recognizers: recognizers,
        hooks: hooks,
        event: event,
    };
}

export function createFixture(t: TestContext, host = createHost(), config: SpeechToTextConfig = {}) {
    const changes: SpeechToTextState[] = [];
    const errors: SpeechToTextError[] = [];
    const engine = createSpeechToText({
        element: host.element as unknown as HTMLElement,
        config: {
            ...config,
            events: {
                onChange: function (state) { return (changes.push(state)); },

                onError: function (error) { return (errors.push(error)); },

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
    };
}
