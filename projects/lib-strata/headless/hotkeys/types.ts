export type HotkeysTarget = Document | HTMLElement | ShadowRoot;

export type HotkeysPlatform = "auto" | "mac" | "standard";

export interface HotkeyContext {
    readonly id: string
    readonly scope: string
    readonly shortcut: string
    readonly event: KeyboardEvent
}

export interface HotkeyBinding {
    id: string
    keys: string | readonly string[]
    handler: (context: HotkeyContext) => unknown
    label?: string
    description?: string
    scope?: string
    enabled?: boolean
    when?: () => boolean
    allowInEditable?: boolean
    allowInControls?: boolean
    repeat?: boolean
    preventDefault?: boolean
    stopPropagation?: boolean
}

export interface HotkeyShortcut {
    readonly value: string
    readonly formatted: string
    readonly spoken: string
    readonly ariaKeyShortcuts: string
}

export interface HotkeyBindingSnapshot {
    readonly id: string
    readonly label?: string
    readonly description?: string
    readonly keys: readonly string[]
    readonly shortcuts: readonly HotkeyShortcut[]
    readonly scope: string
    readonly enabled: boolean
    readonly allowInEditable: boolean
    readonly allowInControls: boolean
    readonly repeat: boolean
    readonly preventDefault: boolean
    readonly stopPropagation: boolean
}

export interface HotkeysInputConfig {
    target: HotkeysTarget | null
    capture: boolean
    enabled: boolean
    platform: HotkeysPlatform
}

export interface HotkeysErrorMetadata {
    readonly bindingId?: string
    readonly cause: unknown
}

export interface HotkeysError {
    readonly id: string
    readonly message: string
    readonly metadata: HotkeysErrorMetadata | null
}

export interface HotkeysEvents {
    onChange?: (state: HotkeysState) => void
    onError?: (error: HotkeysError) => void
}

export interface HotkeysConfig {
    input?: Partial<HotkeysInputConfig>
    events?: HotkeysEvents
}

export interface HotkeysReactiveConfig {
    get input(): HotkeysInputConfig
    set input(value: Partial<HotkeysInputConfig>)
    get events(): HotkeysEvents
    set events(value: HotkeysEvents)
}

export interface HotkeysConfigSnapshot {
    readonly input: Readonly<Omit<HotkeysInputConfig, "target">>
}

export interface HotkeysScopeOptions {
    exclusive?: boolean
}

export interface HotkeysScope {
    readonly name: string
    readonly exclusive: boolean
}

export interface HotkeysState {
    readonly config: HotkeysConfigSnapshot
    readonly bindings: readonly HotkeyBindingSnapshot[]
    readonly scopes: readonly HotkeysScope[]
    readonly platform: Exclude<HotkeysPlatform, "auto">
    readonly listening: boolean
    readonly destroyed: boolean
}

export interface HotkeysOptions {
    config: HotkeysConfig
    bindings?: readonly HotkeyBinding[]
}

export interface HotkeysEngine {
    readonly config: HotkeysReactiveConfig
    register(binding: HotkeyBinding): () => void
    update(id: string, patch: Partial<Omit<HotkeyBinding, "id">>): boolean
    unregister(id: string): boolean
    clear(): void
    pushScope(name: string, options?: HotkeysScopeOptions): () => void
    getState(): HotkeysState
    subscribe(listener: (state: HotkeysState) => void): () => void
    destroy(): void
}

export interface HotkeysConfigFields extends HotkeysInputConfig, HotkeysEvents {}
