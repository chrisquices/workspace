# Upload

A headless file upload queue. The core uses native `File`, `AbortController`, and promises, plus the shared engine configuration and notification helpers. It has no Vue, Dropzone, request-client, or backend dependency. Vue support is a separate import.

## Basic usage

Supply the application's upload function. The engine owns scheduling and state; the function owns the request and response handling.

```ts
import { createUpload } from "workspace-packages/ui-engines/upload";
import type { UploadTransport } from "workspace-packages/ui-engines/upload";

const transport: UploadTransport = async function (file, context) {
    const body = new FormData();
    body.append("file", file);

    const response = await fetch("/uploads", {
        method: "POST",
        body: body,
        signal: context.signal,
    });

    if (!response.ok) throw new Error(`Upload failed (${response.status}).`);

    return response.json();
};

const upload = createUpload({
    transport: transport,
    config: { queue: { concurrency: 3 } },
});

const unsubscribe = upload.subscribe(function (state) {
    // Render status, progress, results, and failures from state.items.
    console.log(state);
});

const ids = upload.addFiles(new File(["Hello"], "hello.txt"));
upload.start();

// When the owner no longer needs the queue:
unsubscribe();
upload.destroy();
```

The endpoint and field name above are application examples. Add authentication and validate response data in the transport as required by your backend. The example uses fetch and therefore has indeterminate upload progress. Use an existing client or native XHR when transfer progress is needed.

`createUpload<TResult>()` preserves the transport's result type. The default is `unknown`.

## Configuration

`config` is required and accepts `{}`. Only these settings are supported:

| Setting | Default | Behavior |
| --- | --- | --- |
| `queue.enabled` | `false` | Allows queued items to begin. Disabling it lets existing requests finish. |
| `queue.concurrency` | `3` | Positive safe integer limiting unsettled transport calls. |
| `events.onChange` | Unset | Receives state snapshots when visible state changes. |
| `events.onError` | Unset | Receives operational errors, including upload failures. |

Update settings through `upload.config`. Nested assignments and partial group assignments use the shared configuration system:

```ts
upload.config.queue.enabled = false;
upload.config.queue = { concurrency: 2 };
upload.config.events.onError = function (error) { console.error(error); };
```

Unknown keys and invalid values throw. A group assignment is validated before committing any member. Omitted settings retain their current values. Set an optional callback to `undefined` to clear it. Changing configuration does not replace the engine or reset uploads.

`start()` enables continuing queue processing, including files added later. Increasing concurrency starts additional eligible work; decreasing it leaves existing requests running. The transport function is fixed at construction.

## Actions

| Method | Behavior |
| --- | --- |
| `addFiles(File \| FileList \| readonly File[])` | Validates the complete input, appends queued items, and returns IDs in input order. |
| `start()` | Sets `queue.enabled` to `true`. |
| `cancel(id)` | Cancels a queued/uploading item. Returns whether it changed state. |
| `retry(id)` | Requeues a failed/cancelled item with cleared progress and outcome. Returns whether accepted. |
| `remove(id)` | Cancels if needed and removes the visible item. Returns whether found. |
| `clear()` | Removes all items and cancels their requests. Preserves configuration. |
| `getState()` | Returns the current immutable snapshot. |
| `subscribe(listener)` | Subscribes to changes and returns an unsubscribe function. Does not emit immediately. |
| `destroy()` | Permanently releases the queue and aborts outstanding requests. Safe to repeat. |

IDs are unique within an engine and are not reused after clear/removal. Adding the same `File` twice creates independent items. Zero-byte files are accepted. Validation of allowed file types, sizes, and counts belongs to file intake and the server.

Items keep their original display order. Scheduling uses FIFO order among eligible items; retries join the end of the pending queue. A retry waiting for its cancelled attempt to settle does not block other eligible files. Successful items must be added again to upload again.

## Transport contract

```ts
type UploadTransport<TResult = unknown> = (
    file: File,
    context: {
        readonly id: string;
        readonly attempt: number;
        readonly signal: AbortSignal;
        readonly reportProgress: (progress: {
            loaded: number;
            total?: number;
        }) => void;
    },
) => Promise<TResult>;
```

One invocation performs one attempt. Resolve only after the application considers the request successful. Reject for HTTP, network, parsing, or application failures. Synchronous throws also become failed attempts. `attempt` starts at one for the first invocation.

The transport must honor an already-aborted signal, respond to later aborts, settle promptly after cancellation, and clean up its request listeners/timers. Timeouts, request formatting, credentials, signed URLs, and response validation belong here.

Cancellation updates visible state immediately, but the attempt retains its concurrency slot until its promise settles. A retry cannot overlap that attempt. Removed requests retain their slots too. A transport that ignores cancellation and never settles will retain a slot.

Late progress and results from cancelled, removed, or destroyed attempts cannot change state. Cancellation does not undo server-side work. Safe retries of requests that might already have committed require application/server idempotency or reconciliation.

## State and progress

Snapshots contain `config`, `items`, `activeCount`, and `destroyed`. `activeCount` includes unsettled cancelled/removed requests. Configuration snapshots contain only queue settings.

Every item has `id`, `file`, `attempt`, `status`, and `progress`. Status is `queued`, `uploading`, `succeeded`, `failed`, or `cancelled`. Successful items have `result`; failed items have `error`. Narrow by `status` to access either. An item starts at attempt zero and increments immediately before each transport invocation.

Progress has `loaded`, `total`, and `ratio`:

- Initially `{ loaded: 0, total: null, ratio: null }`.
- Report finite, nonnegative, cumulative loaded bytes. An optional total must be positive and at least the loaded value.
- The first known total remains fixed for that attempt. Later reports may omit it.
- Invalid, decreasing, conflicting, or stale reports are ignored. Identical reports do not notify.
- With a known total, ratio is `loaded / total`; otherwise it is `null` for an indeterminate UI.
- Reaching ratio `1` does not mean success: the item stays uploading until the transport resolves.
- Success sets ratio to `1` while preserving the last reported byte counters. Failure/cancellation preserve progress; retry resets it.

Transfer bytes can include multipart overhead and need not equal `file.size`.

Engine-owned state, item objects, progress, and error metadata are frozen. Files, results, and original error causes remain opaque application-owned values and retain their identity. Previously returned snapshots do not change.

Each failed attempt produces one `upload-failed` error with `message` and metadata containing `itemId`, `attempt`, and `cause`. Explicit cancellation produces no error callback. A transport rejection named `AbortError` is still a failure unless the engine cancelled it.

State is committed before consumer callbacks run. Callbacks may modify the engine; subscribers receive current state rather than a guaranteed transition log. Synchronously thrown callback errors are isolated using the shared notifier/reporter.

## Vue

```ts
import { reactive } from "vue";
import { useUpload } from "workspace-packages/ui-engines/upload/vue";
import type { UploadConfig } from "workspace-packages/ui-engines/upload";

// In setup() or an active effectScope; transport is the application function above.
const config = reactive<UploadConfig>({ queue: { concurrency: 2 } });
const { engine, state } = useUpload({ transport: transport, config: config });

engine.value?.addFiles(new File(["Hello"], "hello.txt"));
engine.value?.start();
config.queue!.concurrency = 4;
```

The wrapper creates one engine synchronously and accepts a config object, ref, or getter. It tracks nested config changes without rebuilding the queue. `engine` and `state` are shallow-readonly refs; the core engine's configuration remains writable.

Scope disposal stops watching, unsubscribes, destroys the engine, and clears both refs. There is no element, mount measurement, or Dropzone coupling. An active Vue scope is required so automatic cleanup is guaranteed.

## Teardown and boundaries

Destruction disables all work before aborting requests and emits no further callbacks. Afterwards `getState()` returns an empty destroyed snapshot, `addFiles()` returns `[]`, boolean actions return `false`, other actions/configuration writes do nothing, and subscriptions are inert.

The engine does not acquire files, render UI, create previews, deduplicate files, automatically retry, persist work, resume partial transfers, or provide storage-provider adapters. Dropzone and ordinary file inputs can pass their accepted `File` objects to `addFiles`; the application coordinates their separate lifecycles.

## Verification

Run the focused regression suite from `shared/` with the Node version declared in its manifest:

```sh
node --test packages/js/ui-engines/upload/tests/*.test.ts
```

The suite uses native Files and promises, controlled request settlement, and Vue effect scopes. It covers queue limits, cancellation/retry races, stale callbacks, progress, immutable snapshots, callback reentrancy, configuration validation, and scope cleanup without network requests or browser mocks.
