# ui-engines — provider LLM rules

Generated file. For editing, edit the source `llm-*.js` files, not this MORE_RULES.md. Afterwards run quality:fix to regenerate the MORE_RULES.md.

<!-- Source: llm-avoid-pointless-extraction.js -->
## Avoid pointless helper extraction

Do not create helpers that make straightforward code harder to read merely to reduce repetition or line count.

**Bad** — a helper adds indirection without useful reuse:

```ts
function setValue(key, value) {
    canvas[key] = value;
}
setValue('width', width);
setValue('height', height);
```

**Good** — keep simple assignments direct:

```ts
canvas.width = width;
canvas.height = height;
```

Extract when sharing meaningful logic across separate areas serves a concrete purpose. Adjacent repetitive statements alone are not a DRY defect; judge the value of the abstraction in context.

<!-- Source: llm-check-destroyed-before-cache.js -->
## Check destruction before returning cached resources

Check destruction before returning a cached resource that is no longer valid after teardown.

In this example, destroy() revokes the cached download URL. hostWindow is the host document's defaultView.

**Bad** — return the revoked URL before checking destruction:

```ts
function createDownload() {
    if (downloadUrl) return downloadUrl;
    if (destroyed) return null;

    downloadUrl = hostWindow.URL.createObjectURL(blob);
    return downloadUrl;
}
```

**Good** — refuse access after destruction:

```ts
function createDownload() {
    if (destroyed) return null;
    if (downloadUrl) return downloadUrl;

    downloadUrl = hostWindow.URL.createObjectURL(blob);
    return downloadUrl;
}
```

Choose the neutral return value required by the method's contract. Apply this ordering to resources invalidated by teardown; do not assume every cached immutable value becomes invalid after destruction.

<!-- Source: llm-group-related-logic.js -->
## Group related logic by responsibility

Keep related functions and state together in the same domain region; public/private status should not split related logic.

The comments below abbreviate region boundaries to illustrate placement.

**Bad** — text-related operations are split across unrelated regions:

```ts
// Text region
function collectText() {}

// Miscellaneous region
function resetText() {}
```

**Good** — keep both operations in their text domain:

```ts
// Text region
function collectText() {}
function resetText() {}
```

Judge responsibility from behavior and state ownership, not names alone. Regions organize by domain rather than strict call order. Respect genuinely shared helpers and explicit structural rules; do not force unrelated functions together merely because they call one another.

<!-- Source: llm-match-failure-handling.js -->
## Match failure handling to the operation

Use value checks for failure returns and try/catch for thrown failures; route equivalent failures to the same appropriate fallback.

### Failure returned as a value

In this example, findItem() returns null when an item is missing.

**Bad** — catch does not handle a null result:

```ts
try {
    return findItem(id);
} catch {
    return fallback();
}
```

**Good** — check the failure value:

```ts
const item = findItem(id);
if (item === null) return fallback();
return item;
```

### Failure thrown as an exception

JSON.parse() throws for malformed JSON. Checking the returned value does not catch that failure.

**Bad** — parsing can throw before the check runs:

```ts
const data = JSON.parse(text);
if (data === null) return fallback();
return data;
```

**Good** — catch the parsing failure:

```ts
try {
    return JSON.parse(text);
} catch {
    return fallback();
}
```

Choose handling from the operation's actual contract. Some operations need both checks; successfully parsed JSON may still require separate shape or value validation.

<!-- Source: llm-no-app-specific-code.js -->
## Keep app-specific code outside engines

Keep app-specific UI, orchestration, and business workflows outside UI Engines.

<!-- Source: llm-no-silent-config-correction.js -->
## Reject malformed configuration without silent correction

Require the documented input shape and types; reject malformed values instead of silently coercing or normalizing them.

In this example, page must be supplied as a number.

**Bad** — silently accept a string by converting it:

```ts
const page = Number(config.page);
```

**Good** — validate the supplied value:

```ts
const {page: page} = config;

if (typeof page !== 'number') {
    throw new TypeError(`page must be a number.`);
}
```

Keep documented defaults and conversions. Do not automatically repair valid-but-conflicting settings; follow the documented contract. These examples illustrate type handling, not every validation a page number may require.

<!-- Source: llm-no-speculative-abstractions.js -->
## Avoid speculative abstractions

Build abstractions for concrete current needs, not hypothetical future features.

In this example, PDF loading is the only supported operation and no runtime dispatch is needed.

**Bad** — introduce a registry solely for possible future formats:

```ts
const handlers = new Map([['pdf', loadPdf]]);
handlers.get('pdf')(source);
```

**Good** — call the supported operation directly:

```ts
loadPdf(source);
```

Refactor, extract, or split code when a concrete requirement justifies it. Respect user-directed reorganization; when uncertain, present the option rather than reshaping the library speculatively. Registries and other abstractions are appropriate when the current requirements actually need them.

<!-- Source: llm-notify-only-on-state-change.js -->
## Notify only when state changes

Suppress notifications when the observable state matches the last emitted snapshot; the comparison may live centrally in the engine's notify() function.

**Bad** — repeated calls emit unchanged state:

```ts
function notify() {
    if (destroyed) return;
    emit(getState());
}
```

**Good** — compare snapshots before notifying:

```ts
function notify() {
    if (destroyed) return;

    const state = getState();
    if (statesEqual(lastEmittedState, state)) return;

    lastEmittedState = state;
    emit(state);
}
```

statesEqual() represents a comparison appropriate to the engine's state shape; compare meaningful values, not just snapshot identity or notification counters. Keep the saved snapshot protected from later mutation, and record it before invoking subscribers to handle reentrant notifications. Define initial notification behavior explicitly. The shared core notifier currently tracks revisions rather than comparing state values, so using it alone does not establish deduplication.

<!-- Source: llm-report-runtime-errors.js -->
## Report runtime errors as notifications

Report runtime errors through the shared reporter rather than storing error payloads in engine state.

**Bad** — retain the error payload and use state notifications to deliver it:

```ts
lastError = error;
notify();
```

**Good** — report the error without retaining its payload:

```ts
reportError('download-failed', `The download failed.`, error);
```

Persistent conditions such as downloadFailed may still belong in state. Keep error IDs stable across changes, messages clear and suitable for users, and metadata relevant to the underlying failure (null when absent). Existing ESLint rules enforce the shared reporter and ID format.

<!-- Source: llm-require-audio-video-parity.js -->
## Keep matching audio and video behavior synchronized

Apply shared behavior changes to corresponding audio and video paths unless an engine-specific difference justifies divergence.

**Bad** — equivalent paths differ unintentionally:

```ts
// Audio
if (destroyed) return;
notify();

// Video — the equivalent path is missing the guard.
notify();
```

**Good** — both equivalent paths include the same protection:

```ts
// Audio
if (destroyed) return;
notify();

// Video
if (destroyed) return;
notify();
```

When changing one engine, inspect the corresponding region in the other when it exists. Compare responsibilities and behavior, not just text. Preserve legitimate audio/video differences and explain why a shared-looking change does not apply; do not create a missing engine merely to satisfy parity.

<!-- Source: llm-require-clear-validation-errors.js -->
## Explain the expected input in validation errors

After the config field name, clearly describe the input that satisfies the validation check.

**Bad** — the field is named but its requirements are unclear:

```ts
if (!Number.isInteger(initialPage) || initialPage < 1) {
    throw new TypeError(`initialPage is invalid.`);
}
```

**Good** — the message explains both conditions:

```ts
if (!Number.isInteger(initialPage) || initialPage < 1) {
    throw new TypeError(`initialPage must be a positive integer.`);
}
```

Keep messages accurate to the actual checks. ESLint enforces the config-field prefix in individual config guards and the error-message formatting; this review checks clarity and completeness.

<!-- Source: llm-require-complete-state-snapshots.js -->
## Expose complete state snapshots

Expose persistent conditions through getState(); callbacks must not be the only way to discover the current state.

In this example, the engine has a persistent loading condition that affects its display.

**Bad** — loading status is only communicated through callbacks:

```ts
function getState() {
    return {page: page};
}
```

**Good** — the snapshot includes the current loading status:

```ts
function getState() {
    return {page: page, loading: loading};
}
```

Keep state fields with their relevant domains. onChange signals changes rather than carrying information that callers must retain to reconstruct state. Reserve fire-and-forget callbacks for transient occurrences. Keep useful convenience fields even when derivable; remove only genuinely useless or duplicate fields. Completeness means observable engine state, not exposing internal machinery or every private variable.

<!-- Source: llm-require-defensive-collection-copies.js -->
## Return defensive copies of owned collections

Prevent callers from mutating engine-owned collections through returned values, including mutable nested references.

In this example, items is an engine-owned array of primitive values.

**Bad** — expose the internal array:

```ts
function getItems() {
    return items;
}
```

**Good** — return an independent array:

```ts
function getItems() {
    return [...items];
}
```

A shallow copy does not isolate mutable objects inside a collection. Review nested references and copy owned mutable data to the depth required by the contract. Do not blindly clone browser objects, resources, or intentionally shared handles; distinguish owned state from references whose identity is part of the API.

<!-- Source: llm-require-destroyed-state-guards.js -->
## Guard state changes after destruction

Use one authoritative destroyed flag to prevent state mutations and asynchronous continuations from reviving a torn-down engine.

In this example, loadDocument() returns an owned document whose destroy() method releases its resources.

**Bad** — asynchronous work can finish after engine destruction:

```ts
const result = await loadDocument();
document = result;
notify();
```

**Good** — release the late result instead of adopting it:

```ts
const result = await loadDocument();
if (destroyed) {
    await result.destroy();
    return;
}
document = result;
notify();
```

Review mutating entry points and continuations after asynchronous boundaries. An entry guard alone does not protect work that resumes after destruction. Return the neutral value required by each method's contract, and release late-created owned resources using their actual cleanup API. Preserve teardown's own cleanup mutations; do not block them with a blanket guard.

<!-- Source: llm-require-meaningful-persistence.js -->
## Persist only meaningful state

Guard persistence writes against empty or invalid snapshots, even when destroy() has not run.

Media example: source and duration checks apply to this saved progress, not every engine. Choose guards appropriate to the actual persisted data; preserve valid values such as position zero.

**Bad** — a final browser event can overwrite useful progress with empty state:

```ts
function saveProgress() {
    localStorage.setItem(storageKey, JSON.stringify({
        position: position,
        duration: duration,
    }));
}
```

**Good** — reject an unusable media snapshot before writing:

```ts
function saveProgress() {
    if (!source || duration <= 0) return;

    localStorage.setItem(storageKey, JSON.stringify({
        position: position,
        duration: duration,
    }));
}
```
