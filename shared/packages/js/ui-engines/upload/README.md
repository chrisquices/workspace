# Upload

A headless upload engine for files, directory trees, and mixed batches. Directories are real queue entries, so empty directories and entirely empty nested trees are preserved. The engine owns intake, paths, acceptance rules, scheduling, progress, cancellation, retries, and immutable state. Supply one transport function to perform each file or directory operation. Vue bindings are available through a separate import.

## Basic usage

```ts
import { createUpload } from "workspace-packages/ui-engines/upload";
import type { UploadTransport } from "workspace-packages/ui-engines/upload";

const transport: UploadTransport = async function (entry, context) {
    const body = new FormData();
    body.append("kind", entry.kind);
    body.append("path", entry.path);
    if (entry.kind === "file") body.append("file", entry.file);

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
    config: {
        queue: { concurrency: 3 },
        files: { accept: [".txt", ".pdf", "image/*"], maxSize: 20 * 1024 * 1024 },
    },
});

const unsubscribe = upload.subscribe(function (state) {
    console.log(state.items);
});

const result = upload.addEntries([
    new File(["Hello"], "hello.txt"),
    { kind: "directory", path: "documents/empty" },
    { kind: "file", path: "documents/readme.txt", file: new File(["Read me"], "readme.txt") },
], "documents-root");
console.log(result.accepted, result.rejected);
upload.start();

// When the owner no longer needs the queue:
unsubscribe();
upload.destroy();
```

The endpoint and form fields are examples. The transport must handle both entry kinds: a directory operation creates or confirms the destination directory, and a file operation sends its content. Resolve only after that operation succeeds. Request formatting, authentication, HTTP errors, response validation, and storage-specific behavior belong to the transport.

## Files and directories

```ts
type UploadEntry =
    | { readonly kind: "file"; readonly path: string; readonly file: File }
    | { readonly kind: "directory"; readonly path: string };
```

| Intake method | Input | Behavior |
| --- | --- | --- |
| `addFiles(files, destination)` | `File`, `FileList`, or readonly array of Files | Uses each file's `webkitRelativePath` when available, otherwise its name. |
| `addEntries(entries, destination)` | One entry/File or a readonly mixed array, plus a destination string | Groups relative paths by destination. The transport receives the original relative path. |
| `await addHandles(handles, destination)` | Native file/directory handle or readonly mixed array | Recursively reads directory contents, preserving every directory, including empty ones. |

Files named `.DS_Store` are silently ignored, including in nested folders; they are neither accepted nor rejected.

Missing parent directories are added automatically. This alone queues five directory operations, with no files required:

```ts
upload.addEntries({ kind: "directory", path: "one/two/three/four/five" }, "documents-root");
```

To preserve empty folders selected from the filesystem, pass directory handles to `addHandles()` or explicit directory entries to `addEntries()`. A file input's `FileList` contains only files: their relative paths preserve their ancestors, but empty branches are absent from that input. Native handle acquisition depends on browser support and belongs to the application's selection UI; the engine performs the traversal.

Handle intake stages the selection until traversal completes, then validates it using the current file rules and queue paths. A read failure is returned as `read-failed` with its path and cause and prevents the entire selection from being admitted, including readable siblings and known directories. `clear()` and `destroy()` invalidate in-progress collections; late reads cannot add anything and the invalidated call resolves with empty accepted/rejected arrays once its outstanding read returns.

All three methods return an immutable `UploadAddResult`:

```ts
interface UploadAddResult {
    readonly accepted: readonly string[];
    readonly rejected: readonly {
        readonly path: string;
        readonly entry: UploadEntry | null;
        readonly error: UploadError;
    }[];
}
```

`accepted` contains IDs for accepted inputs in input order. Implicit ancestors are available in `state.items`; reusing an existing directory returns its existing ID. A handle selection contributes each discovered file and directory as an input. If any input fails admission or cannot be read, `accepted` is empty and nothing from that call is queued. `rejected` identifies the failing inputs, and each rejection also reaches `events.onError`; otherwise-valid inputs withheld from the batch do not receive individual rejections. An entry can be `null` when reading its filesystem handle failed before an entry was available.

Admission is all-or-nothing for each call. Malformed API input throws before admitting any of that batch. Unsupported file types, invalid paths, size violations, destination conflicts, and handle read failures reject the entire batch without changing existing queue entries or creating implicit directories. Successful batches are committed completely before callbacks run. Accepted IDs describe admission; callbacks can subsequently cancel or remove those entries. Transport failures after admission remain independent per operation and do not roll back successful uploads.

## Paths and hierarchy

Paths are case-sensitive, relative, and use `/`. Absolute paths, drive paths, backslashes, control characters, empty segments, `.` and `..` are rejected. Paths are not silently rewritten.

A directory path can be reused across additions. File paths must be unique within each destination in the retained queue, including completed entries. Each intake call requires a nonempty destination string. A second file at the same path or a file/directory collision is rejected as `path-conflict`, preventing admission of its entire batch. Conflicts are checked against existing entries and within the new batch, including implicit ancestors. To explicitly upload a completed file again, remove its old queue entry and add it again. The same File can be added at different explicit paths.

Children start only after their immediate parent directory succeeds. Siblings and independent roots can run concurrently. A successful directory's result is supplied to each direct child's transport as `context.parent.result`, allowing the application to use server-assigned folder IDs.

If a directory fails, its queued descendants become `blocked` with `blockedBy` identifying the failed ancestor. New entries under failed or cancelled ancestors are blocked too. Retry that ancestor to requeue its unsuccessful subtree; completed operations keep their results. Retrying a descendant alone cannot bypass a failed or cancelled ancestor outside its subtree.

## Configuration

`config` is required and accepts `{}`. Update settings through `upload.config` using nested assignments or partial group assignments.

| Setting | Default | Behavior |
| --- | --- | --- |
| `queue.enabled` | `false` | Allows queued entries to begin. Disabling lets active operations finish. |
| `queue.concurrency` | `3` | Positive safe integer limiting unsettled transport calls, including directory operations. |
| `files.accept` | Unset | Accepts files matching any supplied extension or MIME pattern. |
| `files.exclude` | Unset | Rejects matching files even when accepted by `files.accept`. |
| `files.minSize` | Unset | Inclusive minimum size in bytes. |
| `files.maxSize` | Unset | Inclusive maximum size in bytes. |
| `events.onChange` | Unset | Receives snapshots when visible state changes. |
| `events.onError` | Unset | Receives admission, read, and transport errors. |

```ts
upload.config.queue.enabled = false;
upload.config.queue = { concurrency: 2 };
upload.config.files = { accept: [".png", ".tar.gz", "application/pdf", "image/*"], exclude: [".gif"] };
upload.config.files.maxSize = undefined;
```

Patterns match case-insensitively. Dotted extensions match the destination filename's suffix, including compound extensions such as `.tar.gz`. MIME patterns match the File's declared type; `image/*` matches that MIME family and `*/*` accepts all types, including files with an empty type. Use `.png`, not `*.png`. Empty pattern arrays impose no restriction. Exclusion takes precedence over acceptance.

Size bounds are nonnegative safe integers and `minSize` cannot exceed `maxSize`. Zero-byte files are accepted unless a positive minimum excludes them. Directories are not subject to file rules, but any rejected file prevents all files and directories in that batch from being admitted.

Rules apply at admission; changing them does not remove or revalidate queued entries or retries. These rules inspect names, declared MIME types, and byte sizes, not file contents. The server remains responsible for content validation and destination policy.

Unknown settings and invalid values throw. A group assignment validates all its members before committing. Omitted fields retain their values; setting an optional field to `undefined` clears it. Configuration changes preserve the queue and transport. `start()` enables ongoing processing, including later additions. Raising concurrency starts eligible work; lowering it leaves existing calls running.

## Actions

| Method | Behavior |
| --- | --- |
| `start()` | Enables queue processing. |
| `cancel(id)` | Cancels queued, uploading, or blocked entries. For a directory, applies to its subtree; completed/failed outcomes remain. Returns whether anything changed. |
| `retry(id)` | Requeues failed, cancelled, or blocked entries with cleared progress/outcome. A directory retries eligible entries throughout its subtree without redoing successes. Returns whether anything changed. |
| `remove(id)` | Aborts and removes an entry and, for a directory, its subtree. Returns whether found. |
| `clear()` | Removes all entries, aborts their requests, and invalidates pending intake. Preserves configuration. |
| `getState()` | Returns the current immutable snapshot. |
| `subscribe(listener)` | Subscribes to changes and returns an unsubscribe function. Does not emit immediately. |
| `destroy()` | Permanently releases the queue, invalidates intake, and aborts requests. Safe to repeat. |

IDs are unique within one engine and are not reused after clear/removal. Display order is insertion order, with implicit ancestors inserted before their children. Scheduling is FIFO among eligible entries; retries join the end of the pending queue. Waiting descendants do not block unrelated work.

Cancelling/removing a directory commits the entire subtree change before abort listeners run. Cancellation does not delete or undo anything already created on the server. Removing a queue entry only removes its local state.

## Transport contract

```ts
type UploadTransport<TResult = unknown> = (
    entry: UploadEntry,
    context: {
        readonly id: string;
        readonly attempt: number;
        readonly parent: { readonly id: string; readonly path: string; readonly result: TResult } | null;
        readonly signal: AbortSignal;
        readonly reportProgress: (progress: { loaded: number; total?: number }) => void;
    },
) => Promise<TResult>;
```

`parent` is `null` for a root. Otherwise it describes the immediate successful parent directory; `parent.id` is its engine ID and `parent.result` is its opaque transport result. `createUpload<TResult>()` preserves result types for files, directories, and parent context. Use a result union when file and directory responses differ.

One invocation performs one attempt. Reject for HTTP, network, parsing, or application failures; synchronous throws also become failures. `attempt` starts at one. The transport is captured once at construction.

Honor an already-aborted signal, respond to later aborts, settle promptly after cancellation, and clean up request listeners/timers. Cancellation updates visible state immediately but holds the concurrency slot until the promise settles. Retries and replacement entries cannot overlap an unsettled operation at the same path. Recreating a directory also waits for unsettled operations within its old subtree. A transport that never settles retains its slot.

Late progress and outcomes cannot revive cancelled, removed, or destroyed entries. A cancelled operation may already have committed on the server; the transport/server must provide idempotency or reconciliation when retrying it. An independent `AbortError` rejection counts as failure unless the engine cancelled that attempt.

## State and progress

Snapshots contain `config`, `items`, `status`, `statusFormatted`, `statusSummaryFormatted`, `progress`, `activeCount`, and `destroyed`. `progress` describes the whole retained queue. Configuration snapshots contain queue and file settings. `activeCount` includes unsettled cancelled/removed operations.

Every item has `id`, `entry`, `parentId`, `attempt`, `status`, `statusFormatted`, and `progress`. Item status IDs remain `queued`, `uploading`, `succeeded`, `failed`, `cancelled`, or `blocked`; their labels are `"Queued"`, `"Uploading…"`, `"Succeeded"`, `"Failed"`, `"Cancelled"`, and `"Blocked"`. Narrow by status to read `result`, `error`, or `blockedBy`. An item stays `uploading` through server confirmation. A directory's success means its own operation succeeded; descendants have independent states. Attempt zero means the entry has not started.

Overall status is derived from the retained queue, independently of ETA availability:

| `state.status` | `state.statusFormatted` | Condition |
| --- | --- | --- |
| `idle` | `"Idle"` | No visible entries, including after clear/destruction. |
| `processing` | `"Processing…"` | Operations are running, or queued work is enabled and waiting to start. |
| `finishing` | `"Finishing…"` | All running operations are files awaiting confirmation, with no queued or blocked entries. |
| `paused` | `"Paused"` | Queued work remains, scheduling is disabled, and no visible operation is running. |
| `needs-attention` | `"Needs attention"` | Blocked entries remain with no queued or running work. |
| `completed` | `"Completed"` | All visible entries have terminal outcomes: succeeded, failed, or cancelled. |

Running work takes precedence over paused/blocked work, so disabling scheduling does not label an active request paused. One failed or cancelled entry does not replace the status of an otherwise running queue. `completed` describes the end of queue processing, not universal success; inspect item outcomes to display success/failure/cancellation counts. Aborted requests may still hold slots after their visible entries reach terminal states.

`statusSummaryFormatted` is always a nonempty description of the current queue's counts and outcomes. Use `statusFormatted` for a header and prefer remaining-time text for its subtitle while an estimate is available or being calculated:

```ts
const state = upload.getState();
const header = state.statusFormatted;
const subtitle = state.progress.remainingFormatted ?? state.statusSummaryFormatted;
```

| Queue contents | `statusSummaryFormatted` |
| --- | --- |
| Empty | `"No items added"` |
| Queued | `"12 items queued"` |
| Uploading | `"3 uploading · 7 queued · 2 uploaded"` |
| Paused | `"5 uploaded · 7 waiting"` |
| Finalizing | `"10 uploaded · 2 finalizing"` |
| Blocked | `"10 uploaded · 1 failed · 1 blocked"` |
| Completed successfully | `"12 items uploaded"` |
| Completed with failures | `"10 items uploaded · 2 failed"` |
| Completed with cancellations | `"10 items uploaded · 2 cancelled"` |

Zero counts are omitted. A single category includes `item`/`items` as appropriate, and completed summaries include that noun on their first category. In mixed paused summaries, queued entries are described as `waiting`. Counts include files and directories, including implicit parents, once per retained entry. Retries do not add to the count; removed entries disappear. Finalizing files are counted separately from active transfers and only become `uploaded` after their transport succeeds.

Each item's progress includes byte counters `loaded`, `total`, and `ratio`:

- Byte counters initially have `{ loaded: 0, total: null, ratio: null }`.
- Report finite, nonnegative, cumulative loaded bytes. A known total must be positive and at least the loaded value.
- The first known total remains fixed for that attempt; later reports may omit it.
- Invalid, decreasing, conflicting, duplicate, or stale reports do not change state.
- Known total gives `loaded / total`; otherwise ratio is `null` for indeterminate progress.
- Ratio `1` alone does not mean success. The transport must resolve.
- Success sets ratio to `1` and preserves reported byte counters. Failure/cancellation preserve progress; retry resets it.

Directories and zero-byte files can complete without reporting bytes. Transfer counts may include request overhead. Native fetch has no upload-progress callback; a transport using XHR can forward its progress events.

## Elapsed time, remaining time, and speed

Timing fields and ready-to-display labels are included directly on both `item.progress` and `state.progress`:

| Field | Meaning |
| --- | --- |
| `elapsedSeconds` | Elapsed duration in seconds, including fractional seconds. |
| `elapsedMinutes` | Total elapsed seconds divided by 60. |
| `elapsedHours` | Total elapsed seconds divided by 3,600. |
| `elapsedFormatted` | Dynamic label such as `"1 hour 20 minutes elapsed"`. |
| `remainingSeconds` | Estimated remaining transfer seconds, or `null` when unavailable. |
| `remainingMinutes` | Total remaining minutes, or `null`. |
| `remainingHours` | Total remaining hours, or `null`. |
| `remainingFormatted` | A duration or `"Calculating time remaining…"` during active estimation; otherwise `null`, allowing the summary subtitle to take over. |
| `bytesPerSecond` | Recent measured throughput, or `null` when unavailable. |
| `speedFormatted` | Label such as `"1.5 MB/s"`, or `null`. |

```ts
const state = upload.getState();
console.log(state.status, state.statusFormatted);        // "processing", "Processing…"
console.log(state.progress.remainingFormatted);          // Whole queue
console.log(state.items[0]?.progress.remainingFormatted); // Individual entry
console.log(state.progress.elapsedMinutes);              // Fractional total minutes
```

All numeric units are total durations: 90 seconds is 1.5 minutes and 0.025 hours. Labels use English singular/plural units and omit zero secondary units:

| Duration | Remaining label |
| --- | --- |
| 1h 20m 2s | `"1 hour 20 minutes remaining"` |
| 2m | `"2 minutes remaining"` |
| 1m 12s | `"1 minute 12 seconds remaining"` |
| 8s | `"8 seconds remaining"` |

Elapsed labels use the same format with `elapsed`. Labels show hours/minutes above an hour, minutes/seconds below an hour, and seconds below a minute. Elapsed display rounds down to whole seconds; remaining display rounds up before selecting units. Raw values retain their precision. Speed labels use decimal units (1 kB = 1,000 bytes).

The engine measures time with a monotonic clock. Transfer speed uses a rolling five-second average and requires at least one progress report and one elapsed second. The transport must report a known total to obtain a per-file ETA. Unknown totals, missing progress observations, and stalled transfers yield `null` numeric remaining values. During active estimation, `remainingFormatted` says `"Calculating time remaining…"`. It returns `null` when estimation is inactive or cannot proceed, including queued/terminal entries, empty or paused queues, directory operations, and server finalization. It never returns `undefined` or an empty string. The queue's `statusSummaryFormatted` remains available in all those states.

A stall gradually reduces measured speed to zero; fresh progress restores estimates. Success sets numeric remaining units to zero while `remainingFormatted` becomes `null`. A completed header can therefore show `"12 items uploaded"` as its subtitle instead of `"0 seconds remaining"`. When all reported bytes have transferred but the promise is unresolved, numeric remaining values stay `null`. Once all pending transfers are in that phase, the overall `status` is `finishing` and `statusFormatted` is `"Finishing…"`; `remainingFormatted` is `null` and the summary reports uploaded/finalizing counts. A zero-byte file can enter finalization without a byte report. Directories have elapsed time but no byte-based speed or ETA.

One timer per engine refreshes active snapshots once per second, including during stalls and finalization. Progress reports also refresh the affected entry immediately. Subscribers and Vue bindings receive these updates. Terminal entries retain their final elapsed duration; retries reset the individual attempt's metrics. Timers stop when no visible attempt is running, even if an aborted transport has not settled, and are cleared during destruction.

Queue elapsed time accumulates wall time while at least one visible operation is running. Concurrent operations share that time; idle and paused periods with no running operation do not add time. Directory creation, finalization, and time spent on failed attempts count toward queue elapsed time. Individual retries reset their own clocks while the queue clock retains time already spent. Clearing the queue, removing its last entry, or destroying it resets the queue clock.

Queue byte totals use captured File sizes, including queued and completed files. An in-flight file's payload progress and speed are normalized using its reported transfer total, so request overhead does not inflate the queue's content totals. Files with no known transfer total contribute no inferred in-flight payload bytes; the queue ratio remains `null` while that progress is unknown. Successful files contribute their complete size even if their transport never reported progress.

Queue ETA divides remaining content bytes by the combined measured payload speed of concurrent transfers. It includes files still waiting to start, and adapts as throughput and concurrency change. Numeric ETA stays `null` while rates are unknown or zero, an unfinished directory operation exists, failed/cancelled/blocked work remains, or scheduling is disabled with queued work. The queue time label says `"Calculating time remaining…"` while file transfers are collecting progress and no such directory/outcome/scheduling constraint prevents estimation. Otherwise it returns `null` so the consumer can show `statusSummaryFormatted`. Status text is carried only by `statusFormatted`, independently of remaining-time text. Estimates describe data transfer; unknown server processing time is not predicted.

## Snapshot and error guarantees

Engine-owned state, entries, progress, configuration snapshots, and error metadata are frozen. Files, results, and original error causes preserve their identity and are not frozen by the engine. Previous snapshots do not change.

Admission error IDs are `invalid-path`, `path-conflict`, `unsupported-type`, `excluded-type`, `file-too-small`, and `file-too-large`. Handle reads can produce `read-failed`. Each failed transport attempt produces one `upload-failed` error with `itemId`, `attempt`, `path`, `entry`, and `cause` metadata. Explicit cancellation emits no error.

Unreadable error messages use a safe fallback. If reading a rejection message reenters the engine, newer cancellation/removal/destruction takes precedence. State commits before callbacks; synchronous callback errors are isolated. Callbacks may modify the engine, so subscriptions deliver current snapshots rather than a guaranteed transition log. Scheduling waits for the current callback delivery to finish.

## Vue

```ts
import { reactive } from "vue";
import { useUpload } from "workspace-packages/ui-engines/upload/vue";
import type { UploadConfig } from "workspace-packages/ui-engines/upload";

// In setup() or an active effectScope; transport is the application function above.
const config = reactive<UploadConfig>({
    queue: { concurrency: 2 },
    files: { accept: [".txt"] },
});
const { engine, state } = useUpload({ transport: transport, config: config });
engine.value?.addEntries({ kind: "directory", path: "empty/nested" }, "documents-root");
engine.value?.start();
```

The wrapper creates one engine synchronously and accepts a config object, ref, or getter. Source changes are captured, validated against live settings, and applied only for changed supplied fields. Filter arrays are compared by contents. Unchanged or omitted source fields preserve direct engine writes; set optional fields to `undefined` to clear them.

Replacement callbacks are installed before changed settings can notify. Simultaneous queue disabling takes effect before file-setting callbacks can enqueue more work. Each group is applied together. `engine` and `state` are shallow-readonly refs; engine configuration remains writable.

Scope disposal and manual `engine.value.destroy()` both stop watching, unsubscribe, destroy the engine, and clear both refs. Cleanup is idempotent, including reentrant abort listeners. An active scope is required.

## Teardown and API changes

Destruction disables work before aborting requests and emits no further callbacks. Afterwards state is empty and destroyed, intake returns empty accepted/rejected arrays, boolean actions return `false`, and retained actions/configuration writes/subscriptions are inert.

The entry contract replaces the initial file-only API: transports receive `entry` instead of `file`, item files live at `item.entry.file` after narrowing `entry.kind`, and intake returns `{ accepted, rejected }` instead of a bare ID array. Consumers should handle directory operations explicitly.

The engine provides no rendered UI, previews, automatic retry policy, persisted queue, or resumable-transfer protocol.

## Verification

From `shared/`, using the Node version in its manifest:

```sh
node --test packages/js/ui-engines/upload/tests/*.test.ts
```

The suite covers empty trees, mixed selections, handle traversal and read failures, hierarchy dependencies, path conflicts, file filters, subtree cancellation/retry/removal, stale intake/transport callbacks, concurrency, progress, timing and dynamic labels, stalls, queue estimates, immutable snapshots, callback reentrancy, and Vue cleanup. It uses native Files, controlled promises and clocks, native-handle-shaped fixtures, and Vue effect scopes without network requests.
