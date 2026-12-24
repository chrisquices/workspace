import type { SelectionShortcutCoordinator, SelectionShortcutTarget } from "#headless/selection/types.js";

const coordinators = new WeakMap<Document, SelectionShortcutCoordinator>();
const editableSelector = "input, textarea, select, [role=\"textbox\"], [role=\"searchbox\"], [role=\"combobox\"]";
const arrowControlSelector = "audio, video, [role=\"slider\"], [role=\"spinbutton\"], [role=\"radio\"], [role=\"radiogroup\"], [role=\"tab\"], [role=\"tablist\"], [role=\"listbox\"], [role=\"tree\"], [role=\"treeitem\"], [role=\"grid\"]";
const overlaySelector = "dialog[open], [role=\"dialog\"][data-state=\"open\"], [role=\"alertdialog\"][data-state=\"open\"], [role=\"menu\"][data-state=\"open\"]";

export function registerSelectionShortcuts(target: SelectionShortcutTarget): () => void {
    const document = target.element.ownerDocument;
    let coordinator = coordinators.get(document);

    if (!coordinator) {
        coordinator = createCoordinator(document);

        coordinators.set(document, coordinator);
    }

    const registered = coordinator;

    registered.targets.add(target);

    const focused = findTarget(registered, document.activeElement);

    if (focused) registered.active = focused;

    return function removeRegistration() {
        registered.targets.delete(target);

        if (registered.active === target) {
            registered.active = null;
        }

        if (!registered.targets.size) {
            registered.destroy();
            coordinators.delete(document);
        }
    };
}

function findTarget(coordinator: SelectionShortcutCoordinator, node: Node | null): SelectionShortcutTarget | null {
    let match: SelectionShortcutTarget | null = null;

    for (const target of coordinator.targets) {
        if (target.element.contains(node) && (!match || match.element.contains(target.element))) {
            match = target;
        }
    }

    return match;
}

function resolveTarget(coordinator: SelectionShortcutCoordinator): SelectionShortcutTarget | null {
    if (coordinator.active?.element.isConnected) {
        return coordinator.active.isEnabled() ? coordinator.active : null;
    }

    let fallback: SelectionShortcutTarget | null = null;
    let soleTarget: SelectionShortcutTarget | null = null;
    let eligibleCount = 0;

    for (const target of coordinator.targets) {
        if (!target.element.isConnected || !target.isEnabled()) {
            continue;
        }

        soleTarget = target;
        eligibleCount++;
        if (!target.isDefault()) continue;
        if (fallback) return null;

        fallback = target;
    }

    return fallback ?? (eligibleCount === 1 ? soleTarget : null);
}

function createCoordinator(document: Document): SelectionShortcutCoordinator {
    const coordinator: SelectionShortcutCoordinator = {
        targets: new Set(),
        active: null,
        destroy: destroy,
    };
    const controller = new AbortController();
    const blockedEvents = new WeakSet<KeyboardEvent>();

    function setActiveTarget(event: Event) {
        const target = findTarget(coordinator, event.target as Node | null);

        if (target) coordinator.active = target;
    }

    // Remember overlays before their Escape handler can close and unmount them.
    function handleKeydownCapture(event: KeyboardEvent) {
        if (document.querySelector(overlaySelector)) {
            blockedEvents.add(event);
        }
    }

    function handleKeydown(event: KeyboardEvent) {
        if (event.defaultPrevented || event.altKey || event.shiftKey || blockedEvents.has(event)) {
            return;
        }

        const selectAll = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a";
        const arrow = !event.metaKey && !event.ctrlKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key);

        if (event.key !== "Escape" && !selectAll && !arrow) {
            return;
        }

        const node = event.target as HTMLElement | null;

        if (node?.isContentEditable || node?.closest?.(editableSelector)) {
            return;
        }

        if (arrow && node?.closest?.(arrowControlSelector)) {
            return;
        }

        // Container keyboard handlers already own events originating in any manager.
        if (findTarget(coordinator, node)) return;

        resolveTarget(coordinator)?.handleKeydown(event);
    }

    function registerEventListener<K extends keyof DocumentEventMap>(type: K, listener: (event: DocumentEventMap[K]) => void, capture = false) {
        document.addEventListener(type, listener, {
            capture: capture,
            signal: controller.signal,
        });
    }

    function destroy() {
        controller.abort();
    }

    registerEventListener("pointerdown", setActiveTarget, true);
    registerEventListener("focusin", setActiveTarget, true);
    registerEventListener("keydown", handleKeydownCapture, true);
    registerEventListener("keydown", handleKeydown);

    return coordinator;
}
