import { captureEngineConfig, createErrorReporter, createNotifier, createEngineConfig } from "lib-strata/headless/core";
import type { HotkeyBinding, HotkeysConfigFields, HotkeysEngine, HotkeysErrorMetadata, HotkeysOptions, HotkeysReactiveConfig, HotkeysScope, HotkeysScopeOptions, HotkeysState, HotkeysTarget } from "#headless/hotkeys/types.js";
import { configurationLayout, isHotkeysTarget, resolvePlatform, validateHotkeysConfig } from "#headless/hotkeys/configuration.js";
import { captureBinding, describeShortcut, inputCategory, matchesShortcut, validateBindingShape } from "#headless/hotkeys/bindings.js";
import type { CapturedBinding } from "#headless/hotkeys/bindings.js";

export type { HotkeyBinding, HotkeyBindingSnapshot, HotkeyContext, HotkeyShortcut, HotkeysConfig, HotkeysConfigSnapshot, HotkeysEngine, HotkeysError, HotkeysErrorMetadata, HotkeysEvents, HotkeysInputConfig, HotkeysOptions, HotkeysPlatform, HotkeysReactiveConfig, HotkeysScope, HotkeysScopeOptions, HotkeysState, HotkeysTarget } from "#headless/hotkeys/types.js";

interface Registration {
    binding: CapturedBinding
}

/** Match keyboard combinations and call the eligible binding's handler. */
export function createHotkeys(options: HotkeysOptions): HotkeysEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { bindings: initialBindings = [], config: config } = options;
    const {
        input: { target: target = null, capture: capture = false, enabled: enabled = true, platform: platform = "auto" } = {},
        events: { onChange: onChange, onError: onError } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createHotkeys: 'options' must be an object.`);
        }

        if (options.bindings !== undefined && !Array.isArray(options.bindings)) {
            throw new TypeError(`bindings must be an array.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createHotkeys: 'config' must be an options object.`);
        }

        options = {
            bindings: options.bindings,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(): void {
        if (!isHotkeysTarget(target)) {
            throw new TypeError(`input.target must be a Document, HTMLElement, ShadowRoot, or null.`);
        }

        if (typeof capture !== "boolean") {
            throw new TypeError(`input.capture must be a boolean.`);
        }

        if (typeof enabled !== "boolean") {
            throw new TypeError(`input.enabled must be a boolean.`);
        }

        if (!["auto", "mac", "standard"].includes(platform)) {
            throw new TypeError(`input.platform must be 'auto', 'mac', or 'standard'.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const configValues: HotkeysConfigFields = {
        target: target,
        capture: capture,
        enabled: enabled,
        platform: platform,
        onChange: onChange,
        onError: onError,
    };
    const registrations = new Map<string, Registration>();

    let destroyed = false;
    let routingRevision = 0;
    let registryRevision = 0;
    let attachedTarget: HotkeysTarget | null = null;
    let attachedCapture = false;
    const scopes: HotkeysScope[] = [];
    const configCleanups: Array<() => void> = [];
    const notifier = createNotifier(getState);

    function registerInitialBindings(): void {
        for (const value of initialBindings) {
            const binding = captureBinding(value);

            if (registrations.has(binding.value.id)) {
                throw new TypeError(`Duplicate hotkey id '${binding.value.id}'.`);
            }

            registrations.set(binding.value.id, {
                binding: binding,
            });
        }
    }

    function init(): void {
        registerInitialBindings();
        registerAllEventListeners();

        lastNotifiedState = getState();

        notifier.subscribe(function (state) { configValues.onChange?.(state); });
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = [];

    function registerEventListener(target: EventTarget, capture: boolean): void {
        target.addEventListener("keydown", handleKeydown as EventListener, capture);
        cleanups.push(function () {
            target.removeEventListener("keydown", handleKeydown as EventListener, capture);
        });
    }

    function registerAllEventListeners(): void {
        registerTargetEventListeners();
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    let snapshot: HotkeysState | null = null;
    let snapshotConfig: unknown;
    let snapshotRevision = -1;
    let lastNotifiedState: HotkeysState | null = null;

    function subscribe(listener: (state: HotkeysState) => void): () => void {
        return notifier.subscribe(listener);
    }

    function notify(): void {
        if (destroyed || configuration.isApplying()) return;

        configuration.sync();

        routingRevision++;

        registerTargetEventListeners();

        const state = getState();

        if (state === lastNotifiedState) return;

        lastNotifiedState = state;

        notifier.notify();
    }

    function getState(): HotkeysState {
        const config = configuration.getSnapshot();

        if (!snapshot || snapshotConfig !== config || snapshotRevision !== registryRevision) {
            const platform = resolvePlatform(configValues.target, configValues.platform);

            snapshot = Object.freeze({
                config: Object.freeze({
                    input: Object.freeze({
                        capture: configValues.capture,
                        enabled: configValues.enabled,
                        platform: configValues.platform,
                    }),
                }),
                bindings: Object.freeze([...registrations.values()].map(function (registration) {
                    const binding = registration.binding;
                    const value = binding.value;

                    return Object.freeze({
                        id: value.id,
                        label: value.label,
                        description: value.description,
                        keys: value.keys,
                        shortcuts: Object.freeze(binding.shortcuts.map(function (shortcut) { return describeShortcut(shortcut, platform); })),
                        scope: value.scope,
                        enabled: value.enabled,
                        allowInEditable: value.allowInEditable,
                        allowInControls: value.allowInControls,
                        repeat: value.repeat,
                        preventDefault: value.preventDefault,
                        stopPropagation: value.stopPropagation,
                    });
                })),
                scopes: Object.freeze(destroyed
                    ? []
                    : [
                            Object.freeze({
                                name: "global",
                                exclusive: false,
                            }),
                            ...scopes,
                        ]),
                platform: platform,
                listening: attachedTarget !== null,
                destroyed: destroyed,
            });
            snapshotConfig = config;
            snapshotRevision = registryRevision;
        }

        return snapshot;
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<HotkeysConfigFields, HotkeysReactiveConfig>({
        layout: configurationLayout,
        values: configValues,
        apply: {
            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter<HotkeysErrorMetadata>(value);
            },
        },

        validate: function (update) { validateHotkeysConfig(update.values ?? configValues); },

        canApply: function () { return !destroyed; },

        isOpaque: function (_value, path) { return path[0] === "target"; },

        notify: notify,
        cleanups: configCleanups,
    });

    const reactiveConfig = configuration.config;
    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportingError = false;
    let reportError = createErrorReporter<HotkeysErrorMetadata>(onError);

    function reportFailure(id: "condition-failed" | "handler-failed", bindingId: string, cause: unknown): void {
        if (destroyed || reportingError) return;

        reportingError = true;
        try {
            let message = "The hotkey handler failed.";

            if (id === "condition-failed") {
                message = "The hotkey condition failed.";
            }

            try {
                const detail: unknown = cause instanceof Error ? cause.message : undefined;

                if (typeof detail === "string" && detail.length) {
                    message = detail;
                }
            } catch {

                // Preserve the original cause even when its message cannot be read.
            }

            if (!destroyed) {
                reportError(id, message, Object.freeze({
                    bindingId: bindingId,
                    cause: cause,
                }), true);
            }
        } finally {
            reportingError = false;
        }
    }
    // endregion

    // region --- Bindings ---------------------------------------------------------------------------------------------
    function register(input: HotkeyBinding): () => void {
        if (destroyed) return function () {};

        const binding = captureBinding(input);

        if (destroyed) return function () {};

        if (registrations.has(binding.value.id)) {
            throw new TypeError(`Duplicate hotkey id '${binding.value.id}'.`);
        }

        const registration = {
            binding: binding,
        };

        registrations.set(binding.value.id, registration);

        registryRevision++;

        notify();

        return function () {
            if (registrations.get(binding.value.id) === registration) {
                removeRegistration(binding.value.id);
            }
        };
    }

    function setBinding(id: string, patch: Partial<Omit<HotkeyBinding, "id">>): boolean {
        const registration = registrations.get(id);

        if (destroyed || !registration) return false;

        const revision = routingRevision;

        validateBindingShape(patch, true);

        const binding = captureBinding(Object.assign({}, registration.binding.value, patch));

        if (destroyed || revision !== routingRevision || registrations.get(id) !== registration) {
            return false;
        }

        const previous = registration.binding.value;
        const keys = Object.keys(binding.value) as Array<keyof typeof binding.value>;
        const same = keys.every(function (key) {
            if (key === "keys") {
                return binding.value.keys.length === previous.keys.length && binding.value.keys.every(function (value, index) { return value === previous.keys[index]; });
            }

            return Object.is(binding.value[key], previous[key]);
        });

        if (same) return false;

        registration.binding = binding;
        registryRevision++;

        notify();

        return true;
    }

    function removeRegistration(id: string): boolean {
        if (destroyed || !registrations.delete(id)) {
            return false;
        }

        registryRevision++;

        notify();

        return true;
    }

    function clear(): void {
        if (destroyed || !registrations.size) return;

        registrations.clear();

        registryRevision++;

        notify();
    }
    // endregion

    // region --- Scopes -----------------------------------------------------------------------------------------------
    function addScope(name: string, options: HotkeysScopeOptions = {}): () => void {
        if (destroyed) return function () {};

        if (typeof name !== "string" || !name.trim() || name === "global") {
            throw new TypeError(`A scope needs a nonempty name other than 'global'.`);
        }

        if (!options || typeof options !== "object" || Array.isArray(options)
            || Reflect
                .ownKeys(options)
                .some(function (key) { return key !== "exclusive"; })
                || (options.exclusive !== undefined && typeof options.exclusive !== "boolean")) {
            throw new TypeError(`Scope options accept only an optional exclusive boolean.`);
        }

        const scope = Object.freeze({
            name: name,
            exclusive: options.exclusive ?? false,
        });

        if (destroyed) return function () {};

        scopes.push(scope);

        registryRevision++;

        notify();

        return function () {
            const index = scopes.indexOf(scope);

            if (destroyed || index < 0) return;

            scopes.splice(index, 1);

            registryRevision++;

            notify();
        };
    }
    // endregion

    // region --- Keyboard Dispatch ------------------------------------------------------------------------------------
    function registerTargetEventListeners(): void {
        const target = configValues.enabled ? configValues.target : null;

        if (target === attachedTarget && configValues.capture === attachedCapture) {
            return;
        }

        cleanups.pop()?.();

        attachedTarget = null;
        attachedCapture = configValues.capture;

        if (target) {

            // Keyboard — route shortcuts on the active target
            registerEventListener(target, attachedCapture);
        }

        attachedTarget = target;
    }

    function handleKeydown(event: KeyboardEvent): void {
        if (destroyed || !configValues.enabled || !attachedTarget || typeof event.key !== "string" || event.defaultPrevented || event.isComposing
            || ["Dead", "Process", "Unidentified"].includes(event.key) || event.keyCode === 229 || event.getModifierState("AltGraph")) {
            return;
        }

        const revision = routingRevision;
        const platform = resolvePlatform(configValues.target, configValues.platform);
        const category = inputCategory(event);
        const entries = [...registrations.values()];
        const activeScopes = [...scopes].reverse();

        activeScopes.push({
            name: "global",
            exclusive: false,
        });

        const visited = new Set<string>();

        for (const scope of activeScopes) {
            if (!visited.has(scope.name)) {
                visited.add(scope.name);

                for (const registration of entries) {
                    if (destroyed || revision !== routingRevision || event.defaultPrevented) {
                        return;
                    }

                    const binding = registration.binding;
                    const value = binding.value;

                    if (value.scope !== scope.name || !value.enabled || (event.repeat && !value.repeat)
                        || (category === "editable" && !value.allowInEditable) || (category === "control" && !value.allowInControls)) {
                        continue;
                    }

                    const shortcut = binding.shortcuts.find(function (candidate) { return matchesShortcut(candidate, event, platform); });

                    if (!shortcut || isBindingBlocked(event, value.id, attachedTarget)) {
                        continue;
                    }

                    let allowed = true;

                    try {
                        if (value.when) {
                            const result: unknown = value.when();

                            if (typeof result !== "boolean") {
                                void Promise
                                    .resolve(result)
                                    .catch(function () {});
                                throw new TypeError(`A hotkey condition must return a boolean synchronously.`);
                            }

                            allowed = result;
                        }
                    } catch (cause) {
                        allowed = false;

                        reportFailure("condition-failed", value.id, cause);
                    }

                    if (destroyed || revision !== routingRevision || event.defaultPrevented) {
                        return;
                    }

                    if (!allowed) continue;

                    if (value.preventDefault) {
                        event.preventDefault();
                    }

                    if (value.stopPropagation) {
                        event.stopPropagation();
                    }

                    try {
                        const result = value.handler(Object.freeze({
                            id: value.id,
                            scope: value.scope,
                            shortcut: shortcut.value,
                            event: event,
                        }));

                        void Promise
                            .resolve(result)
                            .catch(function (cause) { reportFailure("handler-failed", value.id, cause); });
                    } catch (cause) {
                        reportFailure("handler-failed", value.id, cause);
                    }

                    return;
                }
            }

            if (scope.exclusive) return;
        }
    }
    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;
        routingRevision++;
        registryRevision++;

        notifier.destroy();
        cleanups.pop()?.();

        attachedTarget = null;

        registrations.clear();

        scopes.length = 0;
        configValues.target = null;
        configValues.enabled = false;
        configValues.onChange = undefined;
        configValues.onError = undefined;
        reportError = createErrorReporter<HotkeysErrorMetadata>(undefined);
        snapshot = null;
        snapshotConfig = undefined;
        lastNotifiedState = null;

        for (const cleanup of configCleanups) cleanup();

        configCleanups.length = 0;
    }
    // endregion

    init();

    return {
        config: reactiveConfig,
        register: register,
        update: setBinding,
        unregister: removeRegistration,
        clear: clear,
        pushScope: addScope,
        getState: getState,
        subscribe: subscribe,
        destroy: destroy,
    };
}

function isBindingBlocked(event: KeyboardEvent, id: string, target: HotkeysTarget): boolean {
    function isBindingBlockedByElement(element: Element): boolean {
        const value = element.getAttribute?.("data-block-hotkeys");

        return value === id || value
            ?.split(/\s+/u)
            .includes(id) === true;
    }

    if (event
        .composedPath()
        .some(function (node) { return (isBindingBlockedByElement(node as Element)); })) {
        return true;
    }

    const root = target.nodeType === 1 ? target.ownerDocument : target;
    const overlays = root?.querySelectorAll?.(
        "[data-block-hotkeys]:is(dialog[open], :popover-open, [data-state=\"open\"]:is([role=\"dialog\"], [role=\"alertdialog\"], [role=\"menu\"], [role=\"listbox\"]))",
    );

    return Array
        .from(overlays ?? [])
        .some(isBindingBlockedByElement);
}
