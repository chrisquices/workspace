<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Input} from 'workspace-packages/ui/input';
import {Label} from 'workspace-packages/ui/label';
import {Switch} from 'workspace-packages/ui/switch';
import {Textarea} from 'workspace-packages/ui/textarea';
import {createClipboard} from 'workspace-packages/ui-engines/clipboard';
import type {ClipboardEngine, ClipboardState, ClipboardWriteItem} from 'workspace-packages/ui-engines/clipboard';

type ClipboardPreview = {
    type: string;
    size: number;
    text: string | null;
    imageUrl: string | null;
};

const clipboardElement = ref<HTMLElement | null>(null);
const engine = shallowRef<ClipboardEngine | null>(null);
const state = shallowRef<ClipboardState | null>(null);
const text = ref('Hello from Strata.');
const html = ref('<p><strong>Hello</strong> from Strata.</p>');
const includeText = ref(true);
const includeHtml = ref(true);
const image = shallowRef<File | null>(null);
const textResult = ref<string | null>(null);
const items = shallowRef<ClipboardPreview[][]>([]);
const message = ref('');
const errors = ref<string[]>([]);
const reading = ref(false);
const imageUrls = new Set<string>();
const capabilities = [
    {key: 'writeText', label: 'Write text'},
    {key: 'readText', label: 'Read text'},
    {key: 'write', label: 'Write rich content'},
    {key: 'read', label: 'Read all formats'},
] as const;
const busy = computed(() => Boolean(state.value?.pending) || reading.value);
const hasContent = computed(() => includeText.value || includeHtml.value || image.value !== null);

onMounted(function () {
    if (!clipboardElement.value) return;

    engine.value = createClipboard({
        element: clipboardElement.value,
        config: {
            onChange(next) {
                state.value = next;
            },
            onError(failure) {
                reportFailure(`${failure.id}: ${failure.message}`);
            },
        },
    });
});

onBeforeUnmount(function () {
    engine.value?.destroy();
    engine.value = null;
    clearResults();
});

function reportFailure(failure: unknown) {
    const description = failure instanceof Error ? failure.message : String(failure);
    errors.value = [...errors.value, description].slice(-5);
}

function clearResults() {
    for (const url of imageUrls) URL.revokeObjectURL(url);

    imageUrls.clear();
    items.value = [];
    textResult.value = null;
    message.value = '';
    errors.value = [];
}

function selectImage(event: Event | null) {
    const input = event?.target as HTMLInputElement | undefined;
    const file = input?.files?.[0] ?? null;
    if (input) input.value = '';

    if (file && (file.type !== 'image/png' || file.size === 0)) {
        reportFailure('Choose a nonempty PNG image.');

        return;
    }

    image.value = file;
}

async function writeText() {
    const current = engine.value;
    if (!current) return;
    clearResults();

    try {
        const success = await current.writeText(text.value);
        if (engine.value !== current || !success) return;
        message.value = 'Text copied to the clipboard.';
    } catch (failure) {
        if (engine.value === current) reportFailure(failure);
    }
}

async function readText() {
    const current = engine.value;
    if (!current) return;
    clearResults();

    try {
        const result = await current.readText();
        if (engine.value !== current || result === null) return;
        textResult.value = result;
        message.value = result === '' ? 'Read an empty text value.' : 'Text read from the clipboard.';
    } catch (failure) {
        if (engine.value === current) reportFailure(failure);
    }
}

async function writeItem() {
    const current = engine.value;
    if (!current || !hasContent.value) return;
    clearResults();
    const item: ClipboardWriteItem = {};
    if (image.value) item['image/png'] = image.value;
    if (includeHtml.value) item['text/html'] = html.value;
    if (includeText.value) item['text/plain'] = text.value;

    try {
        const success = await current.write(item);
        if (engine.value !== current || !success) return;
        message.value = 'Rich content copied to the clipboard.';
    } catch (failure) {
        if (engine.value === current) reportFailure(failure);
    }
}

async function readItems() {
    const current = engine.value;
    if (!current) return;
    clearResults();
    reading.value = true;

    try {
        const result = await current.read();
        if (engine.value !== current || result === null) return;

        const previews = await Promise.all(result.map(async function (item) {
            return Promise.all(item.representations.map(async function (representation) {
                return {
                    type: representation.type,
                    data: representation.data,
                    text: representation.type.startsWith('text/') ? await representation.data.text() : null,
                };
            }));
        }));
        if (engine.value !== current) return;

        items.value = previews.map(function (representations) {
            return representations.map(function (representation) {
                const imageUrl = representation.type === 'image/png' ? URL.createObjectURL(representation.data) : null;
                if (imageUrl) imageUrls.add(imageUrl);

                return {type: representation.type, size: representation.data.size, text: representation.text, imageUrl: imageUrl};
            });
        });
        message.value = `Read ${result.length} clipboard item${result.length === 1 ? '' : 's'}.`;
    } catch (failure) {
        if (engine.value !== current) return;
        clearResults();
        reportFailure(failure);
    } finally {
        if (engine.value === current) reading.value = false;
    }
}
</script>

<template>
    <div ref="clipboardElement" class="space-y-6">
        <header class="space-y-2">
            <h1 class="text-2xl font-semibold tracking-tight">Clipboard playground</h1>
            <p class="text-sm text-foreground-muted">Copy text, HTML, or a PNG, then read what your browser exposes. Reading starts only when you press a read button.</p>
        </header>

        <section v-if="state" class="space-y-3 rounded-lg border border-border bg-card p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-sm font-semibold">Browser support</h2>
                <p class="text-xs text-foreground-muted" role="status">{{ state.pending ? `Pending: ${state.pending}` : reading ? 'Preparing previews' : 'Idle' }}</p>
            </div>
            <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div v-for="capability in capabilities" :key="capability.key" class="space-y-1">
                    <dt class="text-xs text-foreground-muted">{{ capability.label }}</dt>
                    <dd class="text-sm">{{ state.capabilities[capability.key] ? 'Available' : 'Unavailable' }}</dd>
                </div>
            </dl>
            <p v-if="!state.capabilities.secureContext" class="text-sm text-destructive">Clipboard access needs HTTPS or localhost.</p>
            <p class="text-xs text-foreground-muted">Availability indicates browser support. Your browser may request permission when you use an action.</p>
        </section>

        <div class="grid items-start gap-6 lg:grid-cols-2">
            <section class="space-y-4 rounded-lg border border-border bg-card p-4">
                <h2 class="text-sm font-semibold">Text</h2>
                <div class="space-y-2">
                    <Label for="clipboard-text">Plain text</Label>

                    <!-- Plain text -->
                    <Textarea id="clipboard-text" v-model="text" :disabled="busy" class="min-h-36" />
                </div>
                <div class="flex flex-wrap gap-2">

                    <!-- Copy text -->
                    <Button type="button" variant="primary" size="sm" :disabled="!engine || busy || !state?.capabilities.secureContext || !state.capabilities.writeText" :loading="state?.pending === 'write-text'" @click="writeText">
                        Copy text
                    </Button>

                    <!-- Read text -->
                    <Button type="button" variant="outline" size="sm" :disabled="!engine || busy || !state?.capabilities.secureContext || !state.capabilities.readText" :loading="state?.pending === 'read-text'" @click="readText">
                        Read text
                    </Button>
                </div>
                <p class="text-xs text-foreground-muted">Empty text is valid. This field also supplies the plain-text version of a rich item.</p>
            </section>

            <section class="space-y-4 rounded-lg border border-border bg-card p-4">
                <h2 class="text-sm font-semibold">Rich content</h2>
                <div class="space-y-2">
                    <Label for="clipboard-html">HTML source</Label>

                    <!-- HTML source -->
                    <Textarea id="clipboard-html" v-model="html" :disabled="busy" class="min-h-36 font-mono text-xs" />
                </div>
                <div class="flex flex-wrap gap-4">
                    <div class="flex items-center gap-2">
                        <Label for="clipboard-include-html">Include HTML</Label>

                        <!-- Include HTML -->
                        <Switch id="clipboard-include-html" v-model="includeHtml" :disabled="busy" />
                    </div>
                    <div class="flex items-center gap-2">
                        <Label for="clipboard-include-text">Include plain text</Label>

                        <!-- Include plain text -->
                        <Switch id="clipboard-include-text" v-model="includeText" :disabled="busy" />
                    </div>
                </div>
                <div class="space-y-2">
                    <Label for="clipboard-image">PNG image (optional)</Label>

                    <!-- PNG image -->
                    <Input
                        id="clipboard-image"
                        type="file"
                        accept="image/png"
                        :disabled="busy"
                        @change="selectImage" />
                    <div v-if="image" class="flex items-center justify-between gap-2">
                        <p class="truncate text-xs text-foreground-muted">{{ image.name }} · {{ image.size }} bytes</p>

                        <!-- Remove image -->
                        <Button type="button" variant="ghost" size="sm" :disabled="busy" @click="selectImage(null)">
                            Remove image
                        </Button>
                    </div>
                </div>
                <div class="flex flex-wrap gap-2">

                    <!-- Copy rich content -->
                    <Button type="button" variant="primary" size="sm" :disabled="!engine || busy || !hasContent || !state?.capabilities.secureContext || !state.capabilities.write" :loading="state?.pending === 'write'" @click="writeItem">
                        Copy rich content
                    </Button>

                    <!-- Read all formats -->
                    <Button type="button" variant="outline" size="sm" :disabled="!engine || busy || !state?.capabilities.secureContext || !state.capabilities.read" :loading="reading" @click="readItems">
                        Read all formats
                    </Button>
                </div>
                <p class="text-xs text-foreground-muted">Enabled formats are written together as one item. Turn off both text formats to copy only the selected PNG.</p>
            </section>
        </div>

        <section class="space-y-4 rounded-lg border border-border bg-card p-4">
            <div class="flex items-center justify-between gap-3">
                <h2 class="text-sm font-semibold">Results</h2>

                <!-- Clear results -->
                <Button type="button" variant="ghost" size="sm" :disabled="busy" @click="clearResults">
                    Clear results
                </Button>
            </div>
            <p v-if="message" role="status" class="text-sm text-success">{{ message }}</p>
            <ul v-if="errors.length" role="alert" class="space-y-1 text-sm text-destructive">
                <li v-for="(error, index) in errors" :key="index">{{ error }}</li>
            </ul>
            <pre v-if="textResult !== null" class="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-sm">{{ textResult === '' ? '(empty text)' : textResult }}</pre>
            <div v-for="(item, itemIndex) in items" :key="itemIndex" class="space-y-3 rounded-md border border-border p-3">
                <h3 class="text-sm font-medium">Item {{ itemIndex + 1 }}</h3>
                <div v-for="(representation, representationIndex) in item" :key="representationIndex" class="space-y-2">
                    <p class="font-mono text-xs text-foreground-muted">{{ representation.type }} · {{ representation.size }} bytes</p>
                    <pre v-if="representation.text !== null" class="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-xs">{{ representation.text === '' ? '(empty text)' : representation.text }}</pre>
                    <img v-if="representation.imageUrl" :src="representation.imageUrl" :alt="`Clipboard image from item ${itemIndex + 1}`" class="max-h-72 max-w-full rounded-md object-contain" />
                </div>
            </div>
            <p v-if="!message && !errors.length && textResult === null && !items.length" class="text-sm text-foreground-muted">No clipboard content has been read yet.</p>
        </section>
    </div>
</template>
