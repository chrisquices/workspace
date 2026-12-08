import type { HotkeyBinding, HotkeyShortcut } from "workspace-packages/ui-engines/hotkeys/types";

type Modifier = "ctrl" | "alt" | "shift" | "meta" | "mod";

export interface ParsedShortcut {
    readonly value: string
    readonly key: string
    readonly code?: string
    readonly modifiers: readonly Modifier[]
}

export interface CapturedBinding {
    readonly value: Readonly<Required<Omit<HotkeyBinding, "keys" | "label" | "description" | "when">> & Pick<HotkeyBinding, "label" | "description" | "when"> & { keys: readonly string[] }>
    readonly shortcuts: readonly ParsedShortcut[]
}

const modifierNames: Readonly<Record<string, Modifier>> = {
    ctrl: "ctrl",
    control: "ctrl",
    alt: "alt",
    option: "alt",
    shift: "shift",
    meta: "meta",
    cmd: "meta",
    command: "meta",
    mod: "mod",
};

const keyNames: Readonly<Record<string, string>> = {
    esc: "escape",
    escape: "escape",
    return: "enter",
    enter: "enter",
    space: "space",
    spacebar: "space",
    plus: "+",
    tab: "tab",
    backspace: "backspace",
    delete: "delete",
    del: "delete",
    insert: "insert",
    home: "home",
    end: "end",
    pageup: "pageup",
    pagedown: "pagedown",
    arrowup: "arrowup",
    arrowdown: "arrowdown",
    arrowleft: "arrowleft",
    arrowright: "arrowright",
    pause: "pause",
    printscreen: "printscreen",
    contextmenu: "contextmenu",
    capslock: "capslock",
    numlock: "numlock",
    scrolllock: "scrolllock",
};

const keyLabels: Readonly<Record<string, string>> = {
    "escape": "Escape",
    "enter": "Enter",
    "space": "Space",
    "tab": "Tab",
    "backspace": "Backspace",
    "delete": "Delete",
    "insert": "Insert",
    "home": "Home",
    "end": "End",
    "pageup": "PageUp",
    "pagedown": "PageDown",
    "arrowup": "ArrowUp",
    "arrowdown": "ArrowDown",
    "arrowleft": "ArrowLeft",
    "arrowright": "ArrowRight",
    "pause": "Pause",
    "printscreen": "PrintScreen",
    "contextmenu": "ContextMenu",
    "capslock": "CapsLock",
    "numlock": "NumLock",
    "scrolllock": "ScrollLock",
    "+": "Plus",
};

const bindingKeys = ["id", "keys", "handler", "label", "description", "scope", "enabled", "when", "allowInEditable", "allowInControls", "repeat", "preventDefault", "stopPropagation"] as const;

export function validateBindingShape(input: unknown, patch = false): asserts input is HotkeyBinding {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("A hotkey binding must be an object.");
    }

    for (const key of Reflect.ownKeys(input)) {
        if (typeof key !== "string" || !bindingKeys.includes(key as typeof bindingKeys[number]) || (patch && key === "id")) {
            throw new TypeError(`Unknown hotkey binding property '${String(key)}'.`);
        }
    }
}

export function captureBinding(input: HotkeyBinding): CapturedBinding {
    validateBindingShape(input);

    const value = Object.assign({}, input);

    if (typeof value.id !== "string" || !value.id.trim()) {
        throw new TypeError("A binding requires a nonempty id.");
    }

    if (typeof value.handler !== "function") {
        throw new TypeError("A binding requires a handler function.");
    }

    if (value.scope !== undefined && (typeof value.scope !== "string" || !value.scope.trim())) {
        throw new TypeError("scope must be a nonempty string.");
    }

    if (value.when !== undefined && typeof value.when !== "function") {
        throw new TypeError("when must be a function.");
    }

    for (const key of ["label", "description"] as const) {
        if (value[key] !== undefined && typeof value[key] !== "string") {
            throw new TypeError(`${key} must be a string.`);
        }
    }

    for (const key of ["enabled", "allowInEditable", "allowInControls", "repeat", "preventDefault", "stopPropagation"] as const) {
        if (value[key] !== undefined && typeof value[key] !== "boolean") {
            throw new TypeError(`${key} must be a boolean.`);
        }
    }

    const keys = typeof value.keys === "string" ? [value.keys] : value.keys;

    if (!Array.isArray(keys)) {
        throw new TypeError("keys must be a shortcut string or an array of shortcut strings.");
    }

    const shortcuts = new Map<string, ParsedShortcut>();

    for (const key of keys) {
        const parsed = parseShortcut(key);

        shortcuts.set(parsed.value, parsed);
    }

    return Object.freeze({
        value: Object.freeze({
            id: value.id,
            keys: Object.freeze([...shortcuts.keys()]),
            handler: value.handler,
            label: value.label,
            description: value.description,
            scope: value.scope ?? "global",
            enabled: value.enabled ?? true,
            when: value.when,
            allowInEditable: value.allowInEditable ?? false,
            allowInControls: value.allowInControls ?? false,
            repeat: value.repeat ?? false,
            preventDefault: value.preventDefault ?? true,
            stopPropagation: value.stopPropagation ?? false,
        }),
        shortcuts: Object.freeze([...shortcuts.values()]),
    });
}

function parseShortcut(input: unknown): ParsedShortcut {
    if (typeof input !== "string" || !input.trim()) {
        throw new TypeError("A shortcut must be a nonempty string.");
    }

    const parts = input
        .trim()
        .toLowerCase()
        .split("+")
        .map(function (part) { return part.trim(); });
    const main = parts.pop()!;
    const physicalLetter = /^code:key([a-z])$/u.exec(main)?.[1];
    const code = physicalLetter ? `Key${physicalLetter.toUpperCase()}` : undefined;
    const namedKey = Object.hasOwn(keyNames, main);
    const key = physicalLetter ?? (namedKey ? keyNames[main] : main);

    if (!main || Object.hasOwn(modifierNames, main) || (!code && !namedKey && !/^f(?:[1-9]|1\d|2[0-4])$/u.test(main) && Array.from(main).length !== 1)) {
        throw new TypeError(`Invalid shortcut '${input}'. Use one key with optional modifiers; use an array for alternatives.`);
    }

    const modifiers = new Set<Modifier>();

    for (const part of parts) {
        const modifier = Object.hasOwn(modifierNames, part) ? modifierNames[part] : undefined;

        if (!modifier || modifiers.has(modifier)) {
            throw new TypeError(`Invalid modifier in shortcut '${input}'.`);
        }

        modifiers.add(modifier);
    }

    if (modifiers.has("mod") && (modifiers.has("ctrl") || modifiers.has("meta"))) {
        throw new TypeError("Use mod or explicit ctrl/meta modifiers, not both.");
    }

    const ordered = (["ctrl", "alt", "shift", "meta", "mod"] as const).filter(function (modifier) { return modifiers.has(modifier); });

    return Object.freeze({
        value: [...ordered, code ? `code:${code}` : key === "+" ? "plus" : key].join("+"),
        key: key,
        code: code,
        modifiers: Object.freeze(ordered),
    });
}

export function matchesShortcut(shortcut: ParsedShortcut, event: KeyboardEvent, platform: "mac" | "standard"): boolean {
    const modifiers = shortcut.modifiers;
    const ctrl = modifiers.includes("ctrl") || (modifiers.includes("mod") && platform === "standard");
    const meta = modifiers.includes("meta") || (modifiers.includes("mod") && platform === "mac");
    const shift = modifiers.includes("shift");
    const symbol = Array.from(shortcut.key).length === 1 && /[^\p{L}\p{N}\s]/u.test(shortcut.key);
    const key = event.key === " " ? "space" : event.key.toLowerCase();
    const keyMatches = shortcut.code ? event.code === shortcut.code : (Object.hasOwn(keyNames, key) ? keyNames[key] : key) === shortcut.key;

    return keyMatches && event.ctrlKey === ctrl && event.metaKey === meta
        && event.altKey === modifiers.includes("alt") && (event.shiftKey === shift || (symbol && !shift));
}

export function describeShortcut(shortcut: ParsedShortcut, platform: "mac" | "standard"): HotkeyShortcut {
    const modifiers = new Set(shortcut.modifiers.map(function (modifier) {
        if (modifier !== "mod") return modifier;

        return platform === "mac" ? "meta" : "ctrl";
    }));
    const ordered = (["ctrl", "alt", "shift", "meta"] as const).filter(function (modifier) { return modifiers.has(modifier); });
    const labels = {
        ctrl: "Ctrl",
        alt: "Alt",
        shift: "Shift",
        meta: "Meta",
    };
    const symbols = {
        ctrl: "⌃",
        alt: "⌥",
        shift: "⇧",
        meta: "⌘",
    };
    const spoken = {
        ctrl: "Control",
        alt: "Alt",
        shift: "Shift",
        meta: "Meta",
    };
    const aria = {
        ctrl: "Control",
        alt: "Alt",
        shift: "Shift",
        meta: "Meta",
    };
    const key = keyLabels[shortcut.key] ?? shortcut.key.toUpperCase();

    if (platform === "mac") {
        spoken.meta = "Command";
        spoken.alt = "Option";
    }

    return Object.freeze({
        value: shortcut.value,
        formatted: [...ordered.map(function (modifier) { return platform === "mac" ? symbols[modifier] : labels[modifier]; }), key].join(platform === "mac" ? "" : "+"),
        spoken: [...ordered.map(function (modifier) { return spoken[modifier]; }), key].join(" plus "),
        ariaKeyShortcuts: [...ordered.map(function (modifier) { return aria[modifier]; }), key].join("+"),
    });
}

/** Inspect the event's path without relying on constructors from the current window. */
export function inputCategory(event: KeyboardEvent): "editable" | "control" | null {
    let editableResolved = false;

    for (const target of event.composedPath()) {
        const element = target as Element;

        if (element.nodeType !== 1 || typeof element.getAttribute !== "function") {
            continue;
        }

        const tag = element.localName;
        const role = element
            .getAttribute("role")
            ?.split(/\s+/u)[0];

        if (tag === "textarea" || role === "textbox" || role === "searchbox") {
            return "editable";
        }

        if (tag === "input") {
            return /^(?:button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/iu.test(element.getAttribute("type") ?? "text") ? "control" : "editable";
        }

        const editable = element.getAttribute("contenteditable");

        if (!editableResolved && editable !== null) {
            if (["", "true", "plaintext-only"].includes(editable.toLowerCase())) {
                return "editable";
            }

            if (editable.toLowerCase() === "false") {
                editableResolved = true;
            }
        }

        if (["button", "select", "summary"].includes(tag) || (tag === "a" && element.hasAttribute("href"))
            || (role && /^(?:button|link|checkbox|radio|switch|combobox|listbox|option|menu|menubar|menuitem|menuitemcheckbox|menuitemradio|slider|spinbutton|tab|tablist|tree|treeitem|grid|gridcell)$/u.test(role))) {
            return "control";
        }
    }

    return null;
}
