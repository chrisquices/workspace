export interface KeyboardShortcutsError {
    id: string;
    message: string;
    metadata: unknown | null;
}

export interface KeyboardShortcutsEventsConfig {
    onChange?: (state: KeyboardShortcutsState) => void;
    onError?: (error: KeyboardShortcutsError) => void;
}

export interface KeyboardShortcutsConfig {

    /** Replaces the binding collection. Omitted scopes use the engine's element. */
    bindings?: KeyboardShortcutBindingInput[];
    events?: KeyboardShortcutsEventsConfig;
}

export interface KeyboardShortcutBindingInput {

    /** KeyboardEvent.key names with exact modifiers, e.g. ['Meta', 'a']. Held-key repeats do not rerun actions. */
    keys: string[];

    /** Focus must be inside this scope. Defaults to the engine element; 'global' still respects editable and overlay protection. */
    scope?: HTMLElement | 'global';

    /** Defaults to 'ignore' for inputs, textareas, selects, and editable content. */
    editable?: 'ignore' | 'allow';
    run: (event: KeyboardEvent) => void | Promise<void>;
}

export interface KeyboardShortcutBinding extends KeyboardShortcutBindingInput {
    scope: HTMLElement | 'global';
    editable: 'ignore' | 'allow';
}

export interface KeyboardShortcutsConfigFields extends KeyboardShortcutsEventsConfig {
    bindings: KeyboardShortcutBinding[];
}

export interface KeyboardShortcutsReactiveConfig {
    get bindings(): KeyboardShortcutBinding[];
    set bindings(value: KeyboardShortcutBindingInput[]);
    get events(): KeyboardShortcutsEventsConfig;
    set events(value: KeyboardShortcutsEventsConfig);
}

export type KeyboardShortcutsConfigSnapshot = Readonly<Omit<KeyboardShortcutsReactiveConfig, 'events'>>;

export interface KeyboardShortcutsState {
    config: KeyboardShortcutsConfigSnapshot;
    destroyed: boolean;
}

export interface KeyboardShortcutsOptions {
    element: HTMLElement;
    config: KeyboardShortcutsConfig;
}

export interface KeyboardShortcutsEngine {
    readonly config: KeyboardShortcutsReactiveConfig;
    getState(): KeyboardShortcutsState;
    subscribe(listener: (state: KeyboardShortcutsState) => void): () => void;
    destroy(): void;
}

export interface KeyboardShortcutContext {
    focus: Element | null;
    path: EventTarget[];
    overlays: Element[];
    handled: boolean;
}

export interface KeyboardShortcutCandidate {
    binding: KeyboardShortcutBinding;
    distance: number;
}

export interface KeyboardShortcutsRegistration {
    getCandidate(event: KeyboardEvent, context: KeyboardShortcutContext): KeyboardShortcutCandidate | null;
}
