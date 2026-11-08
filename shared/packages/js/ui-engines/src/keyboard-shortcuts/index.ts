import {callConsumer, createErrorReporter, createNotifier} from 'workspace-packages/ui-engines/shared/core';
import {captureEngineConfig, createEngineConfig} from 'workspace-packages/ui-engines/shared/engine-config';
import type {ConfigUpdate} from 'workspace-packages/ui-engines/shared/types';
import type {KeyboardShortcutBinding, KeyboardShortcutBindingInput, KeyboardShortcutCandidate, KeyboardShortcutContext, KeyboardShortcutsConfigFields, KeyboardShortcutsRegistration, KeyboardShortcutsEngine, KeyboardShortcutsOptions, KeyboardShortcutsReactiveConfig, KeyboardShortcutsState} from 'workspace-packages/ui-engines/keyboard-shortcuts/types';

export type {KeyboardShortcutBinding, KeyboardShortcutBindingInput, KeyboardShortcutsConfig, KeyboardShortcutsConfigSnapshot, KeyboardShortcutsEngine, KeyboardShortcutsError, KeyboardShortcutsEventsConfig, KeyboardShortcutsOptions, KeyboardShortcutsReactiveConfig, KeyboardShortcutsState} from 'workspace-packages/ui-engines/keyboard-shortcuts/types';

export function createKeyboardShortcuts(options: KeyboardShortcutsOptions): KeyboardShortcutsEngine {

    // region ----- Configuration ------------------------------------------------------------------------------------------
    validateOptions();

    const {element: element, config: config} = options;
    let {
        bindings: initialBindings = [],
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== 'object' || Array.isArray(options)) {
            throw new TypeError(`createKeyboardShortcuts: 'options' must be an object.`);
        }

        if (!options.element || options.element.nodeType !== 1 || !options.element.ownerDocument || typeof options.element.addEventListener !== 'function' || typeof options.element.removeEventListener !== 'function') {
            throw new TypeError(`createKeyboardShortcuts: 'element' must be an element with an owning document and event listener support.`);
        }

        if (!options.config || typeof options.config !== 'object' || Array.isArray(options.config)) {
            throw new TypeError(`createKeyboardShortcuts: 'config' must be an options object.`);
        }

        options = {...options, config: captureEngineConfig(options.config, configurationLayout)};
    }

    function validateConfig(update?: ConfigUpdate<keyof KeyboardShortcutsConfigFields>): boolean | void {
        if (update) {
            if (destroyed) return false;
            const values = {...configValues, ...(update.values as Partial<KeyboardShortcutsConfigFields>), [update.key]: update.value};

            if (values.onChange !== undefined && typeof values.onChange !== 'function') {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== 'function') {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            if (update.key === 'bindings') {
                update.value = getBindings(values.bindings, element);
            }

            return !destroyed;
        }

        if (!Array.isArray(initialBindings)) {
            throw new TypeError(`bindings must be an array.`);
        }

        initialBindings = getBindings(initialBindings, element);

        if (onChange !== undefined && typeof onChange !== 'function') {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== 'function') {
            throw new TypeError(`events.onError must be a function when provided.`);
        }
    }

    // endregion

    // region ----- Init ---------------------------------------------------------------------------------------------------
    const ownerDocument = element.ownerDocument;
    const configValues: KeyboardShortcutsConfigFields = {bindings: initialBindings as KeyboardShortcutBinding[], onChange: onChange, onError: onError};
    const registration: KeyboardShortcutsRegistration = {getCandidate: getCandidate};
    let destroyed = false;

    function init(): void {
        try {
            const registrations = coordinators.get(ownerDocument) ?? new Set<KeyboardShortcutsRegistration>();
            registrations.add(registration);
            coordinators.set(ownerDocument, registrations);
            cleanups.push(function () {
                registrations.delete(registration);
                if (!registrations.size) coordinators.delete(ownerDocument);
            });
            registerAllEventListeners();
            notifier.subscribe(function () {
                if (!destroyed && onChange) {
                    callConsumer(onChange, getState());
                }
            });
            lastEmittedState = getState();
            configuration.hasChanges();
        } catch (error) {
            destroy();
            throw error;
        }
    }

    // endregion

    // region ----- Event Listeners ----------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = [];

    function registerEventListener<K extends keyof (HTMLElementEventMap & DocumentEventMap)>(target: EventTarget, type: K, handler: (event: (HTMLElementEventMap & DocumentEventMap)[K]) => void, options?: AddEventListenerOptions): void {
        function handleEvent(event: Event): void {
            if (destroyed) return;
            (handler as EventListener)(event);
        }

        target.addEventListener(type, handleEvent, options);
        cleanups.push(function () {
            target.removeEventListener(type, handleEvent, options);
        });
    }

    function registerAllEventListeners(): void {

        // Preserve focus and overlay ownership before other handlers close or move them.
        registerEventListener(ownerDocument, 'keydown', handleKeyCapture, {capture: true});

        // Route unclaimed shortcuts after native controls and local handlers have had their turn.
        registerEventListener(ownerDocument, 'keydown', handleKeydown);
    }

    // endregion

    // region ----- State --------------------------------------------------------------------------------------------------
    const notifier = createNotifier<KeyboardShortcutsState, number>(getState);
    const subscriptions = new Map<(state: KeyboardShortcutsState) => void, () => void>();
    let lastEmittedState: KeyboardShortcutsState | null = null;

    function subscribe(listener: (state: KeyboardShortcutsState) => void): () => void {
        if (typeof listener !== 'function') {
            throw new TypeError(`createKeyboardShortcuts: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        const existing = subscriptions.get(listener);
        if (existing) return existing;
        const detach = notifier.subscribe(function () {
            if (!destroyed) callConsumer(listener, getState());
        });

        function unsubscribe(): void {
            if (subscriptions.get(listener) === unsubscribe) {
                subscriptions.delete(listener);
            }

            detach();
        }

        subscriptions.set(listener, unsubscribe);
        return unsubscribe;
    }

    function notify(): void {
        if (destroyed || configuration.isApplying()) return;
        configuration.sync();
        if (destroyed) return;
        const configChanged = configuration.hasChanges();
        const state = getState();

        if (!configChanged && lastEmittedState && state.destroyed === lastEmittedState.destroyed) {
            return;
        }

        lastEmittedState = state;
        notifier.notify();
    }

    function getState(): KeyboardShortcutsState {
        return {
            config: configuration.getSnapshot(),
            destroyed: destroyed,
        };
    }

    // endregion

    // region ----- Reactive Configuration ---------------------------------------------------------------------------------
    const configuration = createEngineConfig<KeyboardShortcutsConfigFields, KeyboardShortcutsReactiveConfig>({
        layout: configurationLayout,
        values: configValues,
        validate: validateConfig,
        canApply: function () {return !destroyed;},
        apply: {
            onChange: setOnChange,
            onError: setOnError,
        },
        notify: notify,
        reportFailure: function (update, error) {
            if (destroyed) return;
            reportError('config-update-failed', 'A keyboard shortcuts setting could not be updated.', {key: update.key, error: error});
        },
        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    function setOnChange(value: KeyboardShortcutsConfigFields['onChange']): void {
        onChange = value;
        configValues.onChange = value;
    }

    function setOnError(value: KeyboardShortcutsConfigFields['onError']): void {
        onError = value;
        configValues.onError = value;
        reportError = createErrorReporter(value);
    }

    // endregion

    // region ----- Error Handling -----------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    // endregion

    // region ----- Keyboard Routing ---------------------------------------------------------------------------------------
    function handleKeyCapture(event: KeyboardEvent): void {
        if (eventContexts.has(event)) return;
        let focus = ownerDocument.activeElement;
        while (focus?.shadowRoot?.activeElement) focus = focus.shadowRoot.activeElement;
        const overlays = Array.from(ownerDocument.querySelectorAll(overlaySelector)).filter(isVisibleOverlay);
        const path = event.composedPath();
        for (const target of path) {
            const node = target as Element;

            if (typeof node.matches === 'function' && node.matches(overlaySelector) && isVisibleOverlay(node) && !overlays.includes(node)) {
                overlays.push(node);
            }
        }
        eventContexts.set(event, {focus: focus, path: path, overlays: overlays, handled: false});
    }

    function getCandidate(event: KeyboardEvent, context: KeyboardShortcutContext): KeyboardShortcutCandidate | null {
        if (destroyed || !element.isConnected) return null;
        let candidate: KeyboardShortcutCandidate | null = null;
        let activeOverlay: Element | null = null;
        let overlayDistance = Number.POSITIVE_INFINITY;
        for (const overlay of context.overlays) {
            const distance = context.focus ? getAncestorDistance(context.focus, overlay) : -1;

            if (distance >= 0 && distance < overlayDistance) {
                activeOverlay = overlay;
                overlayDistance = distance;
            }
        }
        for (const binding of configValues.bindings) {
            if (!isKeyMatch(binding.keys, event)) continue;
            const focus = context.focus;
            const scope = binding.scope;
            let distance = Number.POSITIVE_INFINITY;

            if (scope !== 'global') {
                if (!scope.isConnected || !focus) continue;
                distance = getAncestorDistance(focus, scope);
                if (distance < 0) continue;
            }

            if (binding.editable === 'ignore' && isEditable(context)) {
                continue;
            }

            if (context.overlays.length && (scope === 'global' || !activeOverlay || getAncestorDistance(scope, activeOverlay) < 0)) {
                continue;
            }

            if (!candidate || distance < candidate.distance) {
                candidate = {binding: binding, distance: distance};
            }
        }
        return candidate;
    }

    function handleKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229) {
            return;
        }

        const context = eventContexts.get(event);
        if (!context || context.handled) return;
        let winner: KeyboardShortcutsRegistration | null = null;
        let match: KeyboardShortcutCandidate | null = null;
        for (const registered of coordinators.get(ownerDocument) ?? []) {
            const candidate = registered.getCandidate(event, context);

            if (candidate && (!match || candidate.distance < match.distance)) {
                winner = registered;
                match = candidate;
            }
        }
        if (winner !== registration || !match) return;
        context.handled = true;
        event.preventDefault();
        if (event.repeat) return;
        const binding = match.binding;
        callConsumer(function (event: KeyboardEvent) {
            try {
                const result = binding.run(event);

                if (result) {
                    void Promise.resolve(result).catch(function (error) {
                        handleBindingFailure(binding, error);
                    });
                }
            } catch (error) {
                handleBindingFailure(binding, error);
            }
        }, event);
    }

    function handleBindingFailure(binding: KeyboardShortcutBinding, error: unknown): void {
        if (destroyed) return;
        reportError('shortcut-failed', 'The keyboard shortcut could not be completed.', {keys: [...binding.keys], error: error});
    }

    // endregion

    // region ----- Destroy ------------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;
        destroyed = true;
        notifier.destroy();
        subscriptions.clear();
        cleanups.forEach(function (cleanup) {callConsumer(cleanup, undefined);});
        cleanups.length = 0;
        lastEmittedState = null;
        initialBindings = [];
        configValues.bindings = [];
        onChange = undefined;
        onError = undefined;
        configValues.onChange = undefined;
        configValues.onError = undefined;
        reportError = createErrorReporter(undefined);
        options = {element: element, config: {}};
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        destroy: destroy,
    };
}

const configurationLayout = {
    bindings: {path: ['bindings']},
    onChange: {path: ['events', 'onChange'], optional: true},
    onError: {path: ['events', 'onError'], optional: true},
} as const;

const coordinators = new WeakMap<Document, Set<KeyboardShortcutsRegistration>>();
const eventContexts = new WeakMap<KeyboardEvent, KeyboardShortcutContext>();
const overlaySelector = 'dialog[open], [role="dialog"]:not([data-state="closed"]):not([hidden]), [role="alertdialog"]:not([data-state="closed"]):not([hidden]), [role="menu"]:not([data-state="closed"]):not([hidden])';
const modifierKeys = ['meta', 'control', 'alt', 'shift'];

function getBindings(value: unknown, element: HTMLElement): KeyboardShortcutBinding[] {
    if (!Array.isArray(value)) {
        throw new TypeError(`bindings must be an array.`);
    }

    const bindings: KeyboardShortcutBinding[] = [];
    for (let index = 0; index < value.length; index++) {
        const binding = value[index] as KeyboardShortcutBindingInput;

        if (!binding || typeof binding !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(binding))) {
            throw new TypeError(`bindings[${index}] must be a binding object.`);
        }

        for (const key of Reflect.ownKeys(binding)) {
            if (typeof key !== 'string' || !['keys', 'scope', 'editable', 'run'].includes(key)) {
                throw new TypeError(`bindings[${index}] contains an unknown property '${String(key)}'.`);
            }
        }

        if (!Array.isArray(binding.keys) || !binding.keys.length || Array.from(binding.keys).some(function (key) {return typeof key !== 'string' || !key.length;})) {
            throw new TypeError(`bindings[${index}].keys must be a nonempty array of key names.`);
        }

        const keys = binding.keys.map(function (key) {return key.toLowerCase();});

        if (new Set(keys).size !== keys.length || keys.filter(function (key) {return !modifierKeys.includes(key);}).length !== 1) {
            throw new TypeError(`bindings[${index}].keys must contain unique modifiers and exactly one non-modifier key.`);
        }

        const scope = binding.scope === undefined ? element : binding.scope;

        if (scope !== 'global' && (!scope || scope.nodeType !== 1 || scope.ownerDocument !== element.ownerDocument || typeof scope.contains !== 'function')) {
            throw new TypeError(`bindings[${index}].scope must be 'global' or an element in the engine's document.`);
        }

        if (binding.editable !== undefined && binding.editable !== 'ignore' && binding.editable !== 'allow') {
            throw new TypeError(`bindings[${index}].editable must be 'ignore' or 'allow'.`);
        }

        if (typeof binding.run !== 'function') {
            throw new TypeError(`bindings[${index}].run must be a function.`);
        }

        bindings.push({keys: [...binding.keys], scope: scope, editable: binding.editable ?? 'ignore', run: binding.run});
    }
    return bindings;
}

function isKeyMatch(keys: readonly string[], event: KeyboardEvent): boolean {
    const names = keys.map(function (key) {return key.toLowerCase();});
    const key = names.find(function (name) {return !modifierKeys.includes(name);});
    return key === event.key.toLowerCase() && names.includes('meta') === event.metaKey
        && names.includes('control') === event.ctrlKey && names.includes('alt') === event.altKey
        && names.includes('shift') === event.shiftKey;
}

function getAncestorDistance(node: Element, ancestor: Element): number {
    let current: Element | null = node;
    let distance = 0;
    while (current) {
        if (current === ancestor) return distance;
        const root = current.getRootNode();
        current = current.parentElement ?? ('host' in root ? (root as ShadowRoot).host : null);
        distance++;
    }
    return -1;
}

function isEditable(context: KeyboardShortcutContext): boolean {
    return [context.focus, ...context.path].some(function (target) {
        const element = target as HTMLElement | null;
        return !!element && (element.isContentEditable || typeof element.closest === 'function'
            && !!element.closest('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"]'));
    });
}

function isVisibleOverlay(element: Element): boolean {
    if (element.closest('[hidden], [inert]')) return false;
    const style = element.ownerDocument.defaultView?.getComputedStyle(element);
    return style?.display !== 'none' && style?.visibility !== 'hidden' && style?.visibility !== 'collapse';
}
