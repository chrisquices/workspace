<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Input} from 'workspace-packages/ui/input';
import {Label} from 'workspace-packages/ui/label';
import {NativeSelect, NativeSelectOption} from 'workspace-packages/ui/native-select';
import {Progress} from 'workspace-packages/ui/progress';
import {Switch} from 'workspace-packages/ui/switch';
import {createUpload} from 'workspace-packages/ui-engines/upload';
import type {UploadEngine, UploadRequest, UploadRequestContext, UploadRequestSource, UploadState, UploadStatus} from 'workspace-packages/ui-engines/upload';

type Scenario = 'success' | 'retry' | 'reject' | 'timeout';
type BodyMode = 'multipart' | 'raw';
type UploadEvent = {id: number; message: string; detail: string | null};

const uploadElement = ref<HTMLElement | null>(null);
const engine = shallowRef<UploadEngine | null>(null);
const state = shallowRef<UploadState | null>(null);
const availability = ref<'checking' | 'available' | 'unavailable'>('checking');
const scenario = ref<Scenario>('success');
const bodyMode = ref<BodyMode>('multipart');
const events = ref<UploadEvent[]>([]);
const connection = new AbortController();
let nextEventId = 0;
let nextSampleId = 0;
const scenarios: Array<{value: Scenario; label: string; description: string}> = [
    {value: 'success', label: 'Success', description: 'Accept the request after 1.5 seconds.'},
    {value: 'retry', label: 'Fail once, then succeed', description: 'Return HTTP 503 on the first attempt, then accept the retry.'},
    {value: 'reject', label: 'Reject the file', description: 'Return HTTP 422. This response is not automatically retried.'},
    {value: 'timeout', label: 'Slow response', description: 'Wait 10 seconds before replying. A shorter request timeout will fail.'},
];
const numericSettings = [
    {key: 'concurrency', label: 'Concurrent requests', min: 1, max: Number.MAX_SAFE_INTEGER},
    {key: 'timeoutMs', label: 'Request timeout (ms; 0 disables)', min: 0, max: 2147483647},
    {key: 'stallTimeoutMs', label: 'Transfer stall timeout (ms; 0 disables)', min: 0, max: 2147483647},
] as const;
const statusLabels: Record<UploadStatus, string> = {
    ready: 'Ready',
    queued: 'Queued',
    preparing: 'Preparing request',
    uploading: 'Sending body',
    'awaiting-response': 'Awaiting response',
    'retry-wait': 'Waiting to retry',
    succeeded: 'Succeeded',
    failed: 'Failed',
    cancelled: 'Cancelled',
};
const cancellable: UploadStatus[] = ['ready', 'queued', 'preparing', 'uploading', 'awaiting-response', 'retry-wait'];
const readyCount = computed(() => state.value?.uploads.filter(function (upload) {
    return upload.status === 'ready';
}).length ?? 0);
const retryCount = computed(() => state.value?.uploads.filter(function (upload) {
    return upload.status === 'failed' || upload.status === 'cancelled';
}).length ?? 0);
const cancelCount = computed(() => state.value?.uploads.filter(function (upload) {
    return cancellable.includes(upload.status);
}).length ?? 0);
const succeededCount = computed(() => state.value?.uploads.filter(function (upload) {
    return upload.status === 'succeeded';
}).length ?? 0);

onMounted(function () {
    if (!uploadElement.value) return;

    engine.value = createUpload({
        element: uploadElement.value,
        config: {
            request: createRequest(scenario.value, bodyMode.value),
            concurrency: 2,
            autoStart: false,
            timeoutMs: 4000,
            stallTimeoutMs: 30000,
            retryDelaysMs: [750, 1500],
            onChange(next) {
                state.value = next;
            },
            onSuccess(result) {
                addEvent(`${result.upload.name}: HTTP ${result.response.status}, attempt ${result.upload.attempt}.`);
            },
            onError(failure) {
                addEvent(`${failure.id}: ${failure.message}`, JSON.stringify(failure.metadata, null, 2) ?? null);
            },
        },
    });

    void fetch('/__strata-upload', {signal: connection.signal}).then(async function (response) {
        const result = await response.json();
        if (connection.signal.aborted) return;

        availability.value = response.ok && result.playground === 'strata-upload' ? 'available' : 'unavailable';
    }).catch(function () {
        if (!connection.signal.aborted) {
            availability.value = 'unavailable';
        }
    });
});

onBeforeUnmount(function () {
    engine.value?.destroy();
    engine.value = null;
    connection.abort();
});

function createRequest(selectedScenario: Scenario, selectedBody: BodyMode): UploadRequestSource {
    return function resolveRequest(context: UploadRequestContext): UploadRequest {
        const url = new URL('/__strata-upload', window.location.origin);
        url.searchParams.set('scenario', selectedScenario);
        url.searchParams.set('attempt', String(context.attempt));

        if (selectedBody === 'raw') {
            return {url: url.href, method: 'PUT', body: 'raw', headers: {'Content-Type': context.type || 'application/octet-stream'}, withCredentials: false};
        }

        return {url: url.href, method: 'POST', body: 'multipart', headers: {}, withCredentials: false, fieldName: 'file', fields: {playground: 'strata'}};
    };
}

function addEvent(message: string, detail: string | null = null) {
    events.value = [{id: ++nextEventId, message: message, detail: detail}, ...events.value].slice(0, 20);
}

function addFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';

    for (const file of files) {
        if (file.size > 50 * 1024 * 1024) {
            addEvent(`${file.name}: choose a file no larger than 50 MiB for this demo.`);
            continue;
        }

        engine.value?.add({file: file});
    }
}

function addSamples() {
    for (let index = 0; index < 3; index++) {
        const file = new File([new Uint8Array(1024 * 1024)], `sample-${++nextSampleId}.bin`, {type: 'application/octet-stream'});
        engine.value?.add({file: file});
    }
}

function setRequestSetting(key: 'scenario' | 'body', value: string) {
    if (!engine.value) return;

    if (key === 'scenario') {
        const choice = scenarios.find(function (item) {
            return item.value === value;
        });
        if (!choice) return;

        scenario.value = choice.value;
    }

    if (key === 'body') {
        if (value !== 'multipart' && value !== 'raw') return;
        bodyMode.value = value;
    }

    engine.value.config.request = createRequest(scenario.value, bodyMode.value);
}

function setSetting(key: typeof numericSettings[number]['key'], event: Event) {
    if (!engine.value) return;

    try {
        engine.value.config[key] = Number((event.target as HTMLInputElement).value);
    } catch (failure) {
        addEvent(failure instanceof Error ? failure.message : String(failure));
    }
}

function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KiB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function formatProgress(ratio: number | null) {
    return ratio === null ? 'Unknown' : `${Math.round(ratio * 100)}%`;
}
</script>

<template>
    <div ref="uploadElement" class="space-y-6">
        <header class="space-y-2">
            <h1 class="text-2xl font-semibold tracking-tight">Upload playground</h1>
            <p class="text-sm text-foreground-muted">Exercise the upload engine against a local demo endpoint. Files are sent to Strata's development or preview server and discarded.</p>
        </header>

        <p v-if="availability === 'checking'" class="text-sm text-foreground-muted">Checking the local demo endpoint…</p>
        <p v-else-if="availability === 'unavailable'" class="rounded-lg border border-border bg-card p-4 text-sm text-foreground-muted">The demo endpoint is unavailable. Run Strata with npm run dev or npm run preview. Static hosting needs its own upload endpoint.</p>

        <div v-if="engine && state" class="grid items-start gap-6 xl:grid-cols-[20rem_1fr]">
            <section class="space-y-5 rounded-lg border border-border bg-card p-4">
                <h2 class="text-sm font-semibold">Request settings</h2>
                <div class="space-y-2">
                    <Label for="upload-scenario">Response scenario</Label>

                    <!-- Response scenario -->
                    <NativeSelect id="upload-scenario" :model-value="scenario" @update:model-value="setRequestSetting('scenario', String($event))">
                        <NativeSelectOption v-for="option in scenarios" :key="option.value" :value="option.value">{{ option.label }}</NativeSelectOption>
                    </NativeSelect>
                    <p class="text-xs text-foreground-muted">{{ scenarios.find(option => option.value === scenario)?.description }}</p>
                </div>
                <div class="space-y-2">
                    <Label for="upload-body">Request body</Label>

                    <!-- Request body -->
                    <NativeSelect id="upload-body" :model-value="bodyMode" @update:model-value="setRequestSetting('body', String($event))">
                        <NativeSelectOption value="multipart">Multipart · POST</NativeSelectOption>
                        <NativeSelectOption value="raw">Raw file · PUT</NativeSelectOption>
                    </NativeSelect>
                </div>
                <div v-for="setting in numericSettings" :key="setting.key" class="space-y-2">
                    <Label :for="`upload-${setting.key}`">{{ setting.label }}</Label>

                    <!-- Numeric request setting -->
                    <Input
                        :id="`upload-${setting.key}`"
                        type="number"
                        :model-value="engine.config[setting.key]"
                        :min="setting.min"
                        :max="setting.max"
                        :step="1"
                        @change="setSetting(setting.key, $event)" />
                </div>
                <div class="flex items-center justify-between gap-3">
                    <Label for="upload-auto-start">Start new files automatically</Label>

                    <!-- Start new files automatically -->
                    <Switch id="upload-auto-start" :model-value="state.autoStart" :disabled="availability !== 'available'" @update:model-value="engine.config.autoStart = Boolean($event)" />
                </div>
                <div class="flex items-center justify-between gap-3">
                    <Label for="upload-retries">Retry temporary failures twice</Label>

                    <!-- Retry temporary failures twice -->
                    <Switch id="upload-retries" :model-value="Boolean(state && engine.config.retryDelaysMs.length)" @update:model-value="engine.config.retryDelaysMs = $event ? [750, 1500] : []" />
                </div>
                <p class="text-xs leading-relaxed text-foreground-muted">Request settings are captured when a file is started or manually retried. Existing attempts keep their settings. Concurrency changes apply immediately; lowering it lets active requests finish.</p>
            </section>

            <div class="min-w-0 space-y-6">
                <section class="space-y-4 rounded-lg border border-border bg-card p-4">
                    <div class="space-y-2">
                        <Label for="upload-files">Choose files · up to 50 MiB each</Label>

                        <!-- Choose files -->
                        <Input
                            id="upload-files"
                            type="file"
                            multiple
                            :disabled="availability !== 'available'"
                            @change="addFiles" />
                    </div>
                    <div class="flex flex-wrap gap-2">

                        <!-- Add three sample files -->
                        <Button type="button" variant="outline" size="sm" :disabled="availability !== 'available'" @click="addSamples">
                            Add three sample files
                        </Button>

                        <!-- Start ready files -->
                        <Button type="button" variant="primary" size="sm" :disabled="availability !== 'available' || !readyCount" @click="engine.start()">
                            Start ready files ({{ readyCount }})
                        </Button>

                        <!-- Retry failed or cancelled -->
                        <Button type="button" variant="outline" size="sm" :disabled="availability !== 'available' || !retryCount" @click="engine.retry()">
                            Retry failed or cancelled
                        </Button>

                        <!-- Cancel pending files -->
                        <Button type="button" variant="outline" size="sm" :disabled="!cancelCount" @click="engine.cancel()">
                            Cancel pending files
                        </Button>

                        <!-- Clear queue -->
                        <Button type="button" variant="ghost" size="sm" :disabled="!state.uploads.length" @click="engine.clear()">
                            Clear queue
                        </Button>
                    </div>
                    <dl class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                        <div><dt class="text-xs text-foreground-muted">Active</dt><dd>{{ state.active }} / {{ state.concurrency }}</dd></div>
                        <div><dt class="text-xs text-foreground-muted">Queued</dt><dd>{{ state.queued }}</dd></div>
                        <div><dt class="text-xs text-foreground-muted">Retry waiting</dt><dd>{{ state.retrying }}</dd></div>
                        <div><dt class="text-xs text-foreground-muted">Succeeded</dt><dd>{{ succeededCount }} / {{ state.uploads.length }}</dd></div>
                    </dl>
                    <div class="space-y-2">
                        <div class="flex flex-wrap justify-between gap-2 text-xs text-foreground-muted">
                            <span>Estimated file progress · {{ formatProgress(state.progress.ratio) }}</span>
                            <span>{{ state.progress.estimatedSentBytes === null ? 'Unknown' : formatBytes(state.progress.estimatedSentBytes) }} / {{ formatBytes(state.progress.totalBytes) }}</span>
                        </div>

                        <!-- Estimated file progress -->
                        <Progress :model-value="state.progress.ratio === null ? null : state.progress.ratio * 100" />
                    </div>
                    <p class="text-xs leading-relaxed text-foreground-muted">Progress comes from the browser and may complete immediately over localhost. Sending 100% of the body does not mean the server accepted it. Use browser network throttling to observe a slower transfer.</p>
                </section>

                <section class="space-y-3">
                    <h2 class="text-sm font-semibold">Files</h2>
                    <p v-if="!state.uploads.length" class="rounded-lg border border-dashed border-border p-6 text-sm text-foreground-muted">Choose files or add the generated samples, then start the queue.</p>
                    <article v-for="upload in state.uploads" :key="upload.id" class="space-y-3 rounded-lg border border-border bg-card p-4">
                        <div class="flex flex-wrap items-start justify-between gap-3">
                            <div class="min-w-0 flex-1 space-y-1">
                                <h3 class="break-all text-sm font-medium">{{ upload.name }}</h3>
                                <p class="text-xs text-foreground-muted">{{ formatBytes(upload.size) }} · {{ upload.type || 'Unknown type' }} · Attempt {{ upload.attempt }}</p>
                            </div>
                            <span :class="[
                                'text-xs font-medium',
                                upload.status === 'failed' ? 'text-destructive' : upload.status === 'succeeded' ? 'text-success' : 'text-foreground-muted',
                            ]">
                                {{ statusLabels[upload.status] }}
                            </span>
                        </div>

                        <!-- Request body progress -->
                        <Progress :model-value="upload.progress.ratio === null ? null : upload.progress.ratio * 100" />
                        <p class="text-xs text-foreground-muted">{{ formatProgress(upload.progress.ratio) }} · {{ formatBytes(upload.progress.sentBytes) }} / {{ upload.progress.totalBytes === null ? 'unknown request size' : formatBytes(upload.progress.totalBytes) }} sent, including multipart overhead.</p>
                        <p v-if="upload.retryAt !== null" class="text-xs text-foreground-muted">Next retry scheduled for {{ new Date(upload.retryAt).toLocaleTimeString() }}.</p>
                        <div class="flex flex-wrap gap-2">

                            <!-- Start file -->
                            <Button v-if="upload.status === 'ready'" type="button" variant="primary" size="sm" :disabled="availability !== 'available'" @click="engine.start(upload.id)">
                                Start file
                            </Button>

                            <!-- Retry file -->
                            <Button v-if="upload.status === 'failed' || upload.status === 'cancelled'" type="button" variant="outline" size="sm" :disabled="availability !== 'available'" @click="engine.retry(upload.id)">
                                Retry file
                            </Button>

                            <!-- Cancel file -->
                            <Button v-if="cancellable.includes(upload.status)" type="button" variant="outline" size="sm" @click="engine.cancel(upload.id)">
                                Cancel file
                            </Button>

                            <!-- Remove file -->
                            <Button type="button" variant="ghost" size="sm" @click="engine.remove(upload.id)">
                                Remove file
                            </Button>
                        </div>
                        <details v-if="upload.response" class="space-y-2 text-xs">
                            <summary class="cursor-pointer text-foreground-muted">Response · HTTP {{ upload.response.status }}</summary>
                            <pre class="overflow-auto whitespace-pre-wrap break-all rounded-md bg-background p-3">{{ upload.response.body }}</pre>
                        </details>
                    </article>
                </section>
            </div>
        </div>

        <section v-if="events.length" class="space-y-3 rounded-lg border border-border bg-card p-4">
            <div class="flex items-center justify-between gap-3">
                <h2 class="text-sm font-semibold">Recent results</h2>

                <!-- Clear results -->
                <Button type="button" variant="ghost" size="sm" @click="events.splice(0)">
                    Clear results
                </Button>
            </div>
            <div v-for="event in events" :key="event.id" class="space-y-2 border-t border-border pt-3 text-sm">
                <p class="break-words">{{ event.message }}</p>
                <details v-if="event.detail" class="text-xs">
                    <summary class="cursor-pointer text-foreground-muted">Failure details</summary>
                    <pre class="mt-2 overflow-auto whitespace-pre-wrap break-all rounded-md bg-background p-3">{{ event.detail }}</pre>
                </details>
            </div>
        </section>
    </div>
</template>
