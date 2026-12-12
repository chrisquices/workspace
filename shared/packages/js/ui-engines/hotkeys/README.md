# Hotkeys

A headless keyboard-shortcut engine. Register keys and a handler; matching input calls the handler. The core uses browser events and plain TypeScript. Vue is available through a separate import.

## Vue

Use inside `setup()` or an active Vue effect scope. `root`, `message`, `hasChanges`, and the handlers below belong to the consumer.

```ts
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";

const { engine, state } = useHotkeys({
    config: () => ({
        input: {
            target: root.value,
        },
        events: {
            onError: (error) => {
                message.value = error.message;
            },
        },
    }),
    bindings: [
        {
            id: "save",
            label: "Save note",
            keys: "mod+s",
            when: () => hasChanges.value,
            allowInEditable: true,
            allowInControls: true,
            handler: save,
        },
        {
            id: "show-shortcuts",
            label: "Show keyboard shortcuts",
            keys: "mod+/",
            allowInEditable: true,
            allowInControls: true,
            handler: openHelp,
        },
        {
            id: "close-shortcuts",
            label: "Close keyboard shortcuts",
            scope: "shortcut-help",
            keys: "escape",
            allowInEditable: true,
            allowInControls: true,
            handler: closeHelp,
        },
    ],
});
```

Pressing Cmd+S on macOS, or Ctrl+S elsewhere, within `root` checks `hasChanges`, prevents the browser's Save action, and calls `save`. A false condition leaves the event untouched; remove `when` if Save should always claim the shortcut.

The wrapper creates one engine synchronously. Configuration accepts an object, ref, or getter. A null root is valid before mount; changing it moves the listener. Initial bindings are captured once. Use engine methods for subsequent binding changes; `when` closures read current application state on each matching event.

`engine` and `state` are shallow-readonly refs. Changed, supplied configuration fields are synchronized; unchanged and omitted fields preserve direct engine writes. Callback changes apply before input settings. Manual `engine.value.destroy()` and scope disposal both stop watchers, detach listeners, and clear both refs. Cleanup is idempotent.

## Core

```ts
import { createHotkeys } from "workspace-packages/ui-engines/hotkeys";

const hotkeys = createHotkeys({
    config: {
        input: { target: document },
    },
    bindings: [
        { id: "save", keys: "mod+s", handler: save },
    ],
});

// When this owner is disposed:
hotkeys.destroy();
```

Imports and construction with `config: {}` are safe without a browser. No listener attaches until a target is supplied.

## Configuration

`config` is required. It accepts `{}`, nested writes, and partial group assignments using the shared engine configuration controller.

| Setting | Default | Meaning |
| --- | --- | --- |
| `input.target` | `null` | Document, HTMLElement, or ShadowRoot to listen on. Element/root targets cover their descendants. |
| `input.capture` | `false` | Listen during capture so shortcuts can run before descendant key handlers. |
| `input.enabled` | `true` | Enables listening. Disabling detaches the listener. |
| `input.platform` | `"auto"` | `"auto"`, `"mac"`, or `"standard"`; controls `mod` and shortcut labels. |
| `events.onChange` | Unset | Receives immutable state snapshots after visible changes. |
| `events.onError` | Unset | Receives handler and condition failures. |

```ts
hotkeys.config.input.enabled = false;
hotkeys.config.input = { target: editor, enabled: true };
hotkeys.config.events.onError = undefined;
```

Automatic platform detection uses the target document's navigator, then the current environment, falling back to `standard`. Explicit platform selection supports deterministic server rendering. Unknown fields and invalid values throw before committing a group. Omitted fields retain their values; `undefined` clears optional callbacks, and `null` clears the target.

## Bindings

| Field | Default | Meaning |
| --- | --- | --- |
| `id` | Required | Unique identifier used for updates and removal. |
| `keys` | Required | A combination or an array of alternatives; `[]` leaves the binding unbound. |
| `handler` | Required | Called on an eligible match. Return values are ignored; promise rejections are handled. |
| `label` | Unset | Optional display name. |
| `description` | Unset | Optional help text. |
| `scope` | `"global"` | Context that must be active. |
| `enabled` | `true` | Enables this binding. |
| `when` | Unset | Synchronous boolean condition checked after keys and input filters match. |
| `allowInEditable` | `false` | Allows input in text fields or editable content. |
| `allowInControls` | `false` | Allows input originating in other interactive controls. |
| `repeat` | `false` | Allows repeated keydown events while holding a key. |
| `preventDefault` | `true` | Prevents the matched browser action before calling the handler. |
| `stopPropagation` | `false` | Stops propagation of a matched event. |

Handlers may ignore their argument or use `{ id, scope, shortcut, event }`. `shortcut` is the normalized alternative that matched. `event` is the original KeyboardEvent; the context object is frozen, but the browser event is not.

## Keys and native behavior

Supported combinations include `s`, `cmd+s`, `mod+s`, `ctrl+shift+s`, `escape`, `arrowdown`, `f1`, `space`, and `plus`. `mod` means Meta/Command on macOS and Control elsewhere. Common aliases include `control`, `command`, `option`, `esc`, and `return`. Modifier order and shortcut spelling are normalized. An array such as `["mod+k", "/"]` supplies alternatives.

Matching uses `KeyboardEvent.key`, not physical key positions. Letter case is ignored, while an explicit Shift modifier remains significant. Extra modifiers do not match. Printable symbols match their produced character and permit the Shift needed to produce it: `?` matches `?`, including Shift+? input. Use `plus` for the literal plus key. Modifier-only shortcuts, physical key-code syntax, and timed sequences such as `g h` are not supported; invalid combinations throw.

The engine listens to `keydown` in the bubbling phase by default. Use `input.capture` with `stopPropagation` to claim matching keys before a nested control handles them. Already prevented events, IME composition, dead/unidentified keys, and AltGraph input are ignored. No pressed-key state or sequence timer is maintained.

Input filtering inspects `composedPath()`, including accessible shadow DOM content. Text inputs, textareas, contenteditable regions, and textbox/searchbox roles require `allowInEditable`. Buttons, links, selects, nontext inputs, and other interactive ARIA widgets require `allowInControls`. A text input does not require both flags. Closed shadow-root internals cannot be inspected from outside that root.

Browser and OS shortcuts can only be intercepted when a cancellable event reaches the target. Iframe documents need their own target. Separate engine instances do not share arbitration; use scopes within one instance when bindings must coordinate.

## Scopes and actions

```ts
// When opening help:
const leaveHelp = hotkeys.pushScope("shortcut-help", { exclusive: true });

// When closing help, including a native dialog close:
leaveHelp();
```

Scopes are explicit; a binding's `scope` does not activate it. `global` is always available beneath the active scope stack. The newest scope gets the first matching opportunity. A nonexclusive scope falls through when no binding qualifies. An exclusive scope blocks lower scopes even when none of its bindings matches.

Within a scope, the first registered eligible binding wins. Only one handler executes per event per instance. Updating a binding preserves its registration order. Repeated scope names are evaluated once, and scope disposers can be called out of order or repeatedly.

| Method | Behavior |
| --- | --- |
| `register(binding)` | Adds one binding and returns an idempotent disposer. Duplicate IDs throw. |
| `update(id, patch)` | Updates a binding atomically. Returns whether anything changed. The ID cannot be changed. |
| `unregister(id)` | Removes a binding; returns whether it existed. |
| `clear()` | Removes all bindings; preserves configuration and scopes. |
| `pushScope(name, options?)` | Activates a named scope and returns its disposer. `global` is reserved. |
| `getState()` | Returns the current immutable snapshot. |
| `subscribe(listener)` | Subscribes to changes; returns an unsubscribe function. Does not emit immediately. |
| `destroy()` | Permanently detaches listening and releases bindings, scopes, callbacks, and subscriptions. |

Disposers retain their registration identity. An old disposer cannot remove a later binding that reused the same ID. Failed updates preserve the existing binding. Setting `keys: []` unbinds an action without removing its description. Saving preferences is the consumer's responsibility.

## State and failures

State contains `config`, `bindings`, `scopes`, resolved `platform`, `listening`, and `destroyed`. The configuration snapshot omits DOM references and callbacks. Binding snapshots omit handlers and conditions. `enabled` describes the setting; conditions are evaluated at dispatch time, not in snapshots.

Each binding includes normalized `keys` and `shortcuts` descriptors with `value`, `formatted`, `spoken`, and `ariaKeyShortcuts`. These are optional to consume: no computed values or presentation code are required for a handler to work. For example, `mod+s` formats as `⌘S` on Mac and `Ctrl+S` on a standard platform.

Engine-owned snapshots and arrays are frozen and stable until a visible change. Caller-owned targets, callbacks, browser events, and error causes retain their identity. Key presses do not emit state changes unless a handler changes the engine.

Runtime errors have `{ id, message, metadata: { bindingId, cause } }`. A throwing or nonboolean condition reports `condition-failed` and allows another eligible binding to match. A thrown handler or rejected promise reports `handler-failed`. Native event prevention occurs before the handler, so a handler failure does not undo it.

Reentrant condition changes invalidate the current dispatch before invoking a stale handler. Callbacks may change or destroy the engine. Synchronous notification errors are isolated by the shared notifier. Destruction makes retained actions and configuration writes inert, and late promise rejections remain handled without emitting callbacks. Application work already started by a handler is not cancelled.

## Verification

From `shared/`:

```sh
node --test packages/js/ui-engines/hotkeys/tests/*.test.ts
```

Focused tests cover modifier matching, alternatives, conditions, editable/control filtering, scopes, registration updates, immutable snapshots, runtime errors, reentrancy, configuration changes, and Vue cleanup. They use native EventTarget dispatch with fixtures for the DOM fields matching reads; they do not emulate browser or operating-system shortcut interception.
