# Headless Package Conventions

This document defines package integration and implementation rules for framework-independent controllers under `packages/js/ui-interactions`.

Public package subpaths resolve directly to TypeScript source. Consumers keep the same `workspace-packages/ui-interactions/*` imports and use their existing TypeScript-capable bundler; no Workspace build or watch process is required. Public types are exported from the implementation modules.

---

## File Location and Naming

`packages/js/ui-interactions/src/{controller-name}.ts`


---

## Canonical Structure

Use this shared engine implementation shape:

1. Imports and shared constants.
2. Configuration defaults and validation.
3. Instance state.
4. Public engine API.
5. Engine lifecycle and event registration.
6. Feature-specific regions.
7. Private helpers.
8. Initialization.
9. Returned public handle.

---

## Responsibilities and Boundaries

- **Owns** — Shared engine package integration, engine-specific structure, lifecycle, validation, state contracts, and consumer-facing engine contracts.
- **Delegates** — App-specific orchestration to the consuming app.
- **Must not contain** — App-specific UI behavior, duplicated shared code copied from consuming apps, JavaScript conventions owned by code guidelines, general conventions owned by code guidelines, or framework-specific application conventions.

---

## Atelier Package Integration

1. Treat `packages/js/ui-interactions` as the canonical source for shared, framework-independent controllers.
2. Do not copy controllers into an app.
3. Make reusable controller changes directly in `packages/js/ui-interactions`.
4. Keep app-specific orchestration and UI outside `packages/js/ui-interactions`; move code into the package only when it is genuinely reusable behavior.
5. Before inspecting, creating, editing, or reviewing engine code, read and follow the complete implementation contract below.

---

## Functions and Closures

- Register every event listener inside one `registerAllEventListeners()` function.
- Group event listener registrations by domain with a standalone comment naming each group.
- Route every listener registration through the register-and-track helper.
- Keep option gates inside the individual handler.
- Call `registerAllEventListeners()` once from `init()`.

```js
function registerAllEventListeners() {

    // Playback Controls
    registerEventListener(video, "progress", function () {
        notify();
    });

    // Keyboard Shortcuts
    registerEventListener(playerContainer, "keydown", function (event) {
        handleKeyboardShortcut(event);
    });
}
```

---

## Structure and Layout

- Group related logic into cohesive, well-scoped domains, one per banner/region (each region is a domain). Keep all of a domain's logic together and scope it tightly. Don't expect strict top-to-bottom dependency/call order; functions reference each other both ways, and regions organize by domain, not by call sequence.
- Place a family of like things (state variables, getters, validation checks) in the one home that can hold 100% of them — never a partial split where the majority scatters to domains and a leftover subset falls back to a default bucket; if even one member is domainless, the whole family shares the default bucket until every member has a home. This is a passive rule: follow it silently when writing new code and don't narrate or police it; the user drives reorganization and does the moving themselves.
- Place a data-shape factory immediately before its heaviest consumer, not up with the other helpers.
- Keep the boot sequence in `init()`: wire up subscribers/listeners, restore persisted preferences, apply config to the element, then start.
- The consumer experience is plug-and-play: one `create*(element, config)` call is the entire integration — every capability is switched on through config, every reaction arrives through the config callbacks, and nothing else is asked of the consumer (no data attributes on markup, no required classes, no second setup call, no globals). The returned handle is equally curated: a method earns its export only if a consumer would realistically call it — capability alone is not a reason to expose it, and every export should be exercisable by a real UI.
- Stay narrow: do not refactor, abstract, or fragment speculatively or on reflex; do it only when you have genuinely reasoned it through. The user drives most refactoring; your role is the initial, foundational structure, not ongoing refactors. When unsure, leave the code as-is and surface the option rather than reshaping it yourself.
- Apply DRY only when the same logic recurs across different AREAS of the code; do not extract a tight run of co-located verbatim sibling lines just to save lines, and do not flag co-located repetition as a DRY defect.

---

## Validation and Contracts

- State is the single render source: `getState()` returns the full snapshot a consumer renders from, and `onChange` only signals that it changed — never carries data a consumer must store to avoid losing. Every persistent condition lives as a state field on the feature it belongs to; only instant occurrences go through fire-and-forget callbacks. A state field earns its place by saving the consumer real code — "technically derivable from other fields" is not grounds for cutting a convenience field; only genuine uselessness or true duplication is.
- `notify()` fires subscribers only when the state snapshot actually changed: dedupe against the last emitted snapshot (a serialized fingerprint is enough) before calling anyone, so media-event echoes and no-op mutations cost nothing. This is a consumer-facing guarantee, not an optimization — it lets a consumer treat every `onChange` as "something is different, re-render" without diffing on their side.
- Config given at creation defines what the instance *is* — its content, identity, and metadata. Don't offer runtime setters that swap that identity in place (new sources, new item list, new id): they silently strand every sibling feature derived from the old identity, and completing the swap honestly means re-running most of creation anyway. Changing content means destroy-and-recreate — the one supported path, and what any reactive frontend does naturally. Runtime setters exist only for behavior the user changes mid-session (volume, toggles, selection among the configured items).
- Creation-time validation errors must be clear and prefixed with the engine factory name.

  ```js
  throw new TypeError("createWidget: the 'size' option must be a positive number.");
  ```
- Fail loud on malformed config shape/type, but do not babysit valid-but-contradictory developer misconfiguration. Give a contract; the dev obeys, and the contradictory result is correct. Require the documented input format; do not silently normalize a malformed value for the developer; they do the extra work.
- Validate a constructor's primary argument with a duck-typed capability check (e.g. `typeof x.someMethod === "function"`), not `instanceof`, so it works across realms/iframes.

  ```js
  if (typeof element.addEventListener !== "function") {
      throw new TypeError("createWidget: 'element' must be a DOM element.");
  }

  // not:  if (!(element instanceof HTMLElement))  // breaks for an element from another document/iframe
  ```
- Use `typeof x !== "boolean"` for options WITH a destructure default; `x !== undefined && <malformed>` for options with NO default; the presence guard encodes defaultedness. Match the numeric predicate to the quantity: `Number.isInteger` for a count, `Number.isFinite` for sizes; word the error to match.
- Downstream, trust exactly what the boundary validated: branch with the cheapest bare check (the raw boolean for a flag, a truthy guard for an optional limit, since validation already forbade 0), and don't re-check `!== undefined` or re-establish what validation already guaranteed; a guard for something the boundary did not cover is still legitimate.
- Use early-return guards at the top for not-applicable / already-in-state / nothing-to-do cases, so the body runs unindented on the real path.
- Return a defensive copy of any owned collection crossing the boundary, never the live array.

  ```js
  function items() {
      return owned.slice(); // a copy: callers can't mutate the live collection
  }
  ```
- Surface every runtime error as a fire-and-forget notification through the shared `createErrorReporter` factory: the instance's `reportError(id, text, metadata)` fires `{id, message, metadata}` at the consumer's `onError` and the engine stores nothing — keeping, toasting, or ignoring an error is entirely the consumer's job. The `id` is a stable kebab-case key the developer matches on (branching/i18n); the `message` is a polished, properly-written user-facing sentence (real users read it, so not amateur-sounding); `metadata` carries sub-lib-specific payloads (null when there are none). One shared factory across all sub-libs so the shape can't drift.

  ```js
  const reportError = createErrorReporter(onError); // one per instance, created from the shared factory
  reportError("network-error", "The video could not be loaded because of a network error.");
  ```
- Anything read back from storage (localStorage, a persisted snapshot, a saved preference) is untrusted input, not validated config: it may be stale, written by another instance with different content, or hand-edited. Restoring it must degrade silently — a stale reference simply matches nothing and nothing happens; never throw on it, never let it override what the current config makes impossible, and never re-save it blindly. Validate-once-trust-forever applies to what came through the boundary this session; storage is always from outside the boundary.
- Distinguish a value-check failure (an `if`-return on a `null` return) from a throwing-op failure (`try/catch`), coding each to its mechanism but routing both to the same neutral fallback.

  ```js
  const context = canvas.getContext("2d");
  if (!context) {
      return fallback(); // value-check: getContext returns null, never throws
  }

  try {
      context.drawImage(video, 0, 0); // throwing op: drawImage can throw, so try/catch
  } catch {
      return fallback();
  }
  ```

---

## Resource and Async Lifecycle

- Funnel every consumer-supplied callback through a try/catch isolation wrapper; never call one directly: a throwing subscriber must not abort an in-progress update or starve other subscribers, and the error surfaces to the console.

  ```js
  function callConsumer(callback, argument) {
      try {
          callback(argument);
      } catch (error) {
          console.error("createWidget: a consumer callback threw:", error);
      }
  }
  ```
- Set one `destroyed` flag and guard every state-mutating/async re-entry point so it returns a neutral value (matching the function's empty-but-valid contract) when destroyed. Place the guard ABOVE any memoization-cache hit so a torn-down instance never returns a stale cached resource.
- Never rely on `destroy()` having run: on a hard reload or navigation the consumer's framework teardown never fires, listeners stay attached through document unload, and the browser may fire events (a final `pause`, `abort`, `visibilitychange`) against an element it has already emptied. Any handler that persists data must therefore refuse a meaningless snapshot — guard on the fields that make the write worth keeping (a missing source, a zero duration, an empty payload) rather than trusting that teardown ordering protected it.
- Never attach a listener with a bare `addEventListener`; route every one through a register-and-track helper that attaches and pushes a matching detach closure in the same breath, so you can't add one without recording how to remove it.
- Create every node via the host document the instance was given (never a global), and scope document/window listeners to that same document/window, so the code works inside iframes and across realms.

---

## Audio Video Parity

- Keep `audio.ts` and `video.ts` in sync. They are deliberate near-clones over the same `HTMLMediaElement` core, with most regions differing only in the element they drive.
- When a change touches one file, inspect the matching region in the paired file and apply the same change when the code matches.
- If the change does not carry over, state why.
- Treat drift between these two files as a defect.

---

## Misc

- When the browser already has a mechanism for the job, hand the job to the browser instead of rebuilding it in JS: native fallback and selection beats a hand-rolled picker, a missing property falling back to the platform's own default beats filling the default yourself, and state the platform already persists beats a shadow copy of it. The native path is tested against every edge case you haven't thought of; a JS reimplementation is a second source of truth that can only drift.

---

## Complete Example

None.

---

## Reference Implementation

None.
