import type { HotkeysTarget } from "workspace-packages/ui-engines/hotkeys";

export interface KeyboardInput {
    ctrlKey?: boolean
    metaKey?: boolean
    altKey?: boolean
    shiftKey?: boolean
    repeat?: boolean
    isComposing?: boolean
    keyCode?: number
    altGraph?: boolean
    prevented?: boolean
    path?: EventTarget[]
}

/** Native event dispatch with only the DOM surface that matching actually reads. */
export class KeyboardTarget extends EventTarget {
    nodeType = 1;
    localName = "div";
    ownerDocument = {
        defaultView: {
            navigator: {
                platform: "Linux",
            },
        },
    };

    attributes = new Map<string, string>();
    listeners = new Set<EventListenerOrEventListenerObject>();

    get target(): HotkeysTarget {
        return this as unknown as HTMLElement;
    }

    getAttribute(name: string): string | null {
        return this.attributes.get(name) ?? null;
    }

    hasAttribute(name: string): boolean {
        return this.attributes.has(name);
    }

    override addEventListener(type: string, callback: EventListenerOrEventListenerObject | null, options?: AddEventListenerOptions | boolean): void {
        super.addEventListener(type, callback, options);

        if (type === "keydown" && callback) {
            this.listeners.add(callback);
        }
    }

    override removeEventListener(type: string, callback: EventListenerOrEventListenerObject | null, options?: EventListenerOptions | boolean): void {
        super.removeEventListener(type, callback, options);

        if (type === "keydown" && callback) {
            this.listeners.delete(callback);
        }
    }

    key(key: string, input: KeyboardInput = {}): KeyboardEvent {
        const path = input.path ?? [this];
        const event = Object.assign(new Event("keydown", {
            bubbles: true,
            cancelable: true,
        }), {
            key: key,
            ctrlKey: input.ctrlKey ?? false,
            metaKey: input.metaKey ?? false,
            altKey: input.altKey ?? false,
            shiftKey: input.shiftKey ?? false,
            repeat: input.repeat ?? false,
            isComposing: input.isComposing ?? false,
            keyCode: input.keyCode ?? 0,

            getModifierState: function (name: string) { return name === "AltGraph" && (input.altGraph ?? false); },

            composedPath: function () { return path; },
        }) as unknown as KeyboardEvent;

        if (input.prevented) event.preventDefault();

        this.dispatchEvent(event);

        return event;
    }
}
