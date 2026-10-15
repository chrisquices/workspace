<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import {
    ArrowDownToLine,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    FileText,
    FolderOpen,
    LockKeyhole,
    Minus,
    Plus,
    RotateCcw,
    RotateCw,
} from '@lucide/vue';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    watch,
} from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import {
    NativeSelect,
    NativeSelectOption,
} from 'workspace-packages/ui/native-select';
import { Textarea } from 'workspace-packages/ui/textarea';
import { createPdf } from 'workspace-packages/ui-interactions/pdf';
import type {
    PdfEngine,
    PdfFit,
    PdfSource,
    PdfState,
} from 'workspace-packages/ui-interactions/pdf';
import ComponentHeader from '@/components/app/catalog/ComponentHeader.vue';
import ComponentHeaderDescription from '@/components/app/catalog/ComponentHeaderDescription.vue';
import ComponentHeaderTitle from '@/components/app/catalog/ComponentHeaderTitle.vue';
import lockedSampleUrl from '../../../assets/demo/strata-field-guide-locked.pdf?url';
import sampleUrl from '../../../assets/demo/strata-field-guide.pdf?url';

const surface = ref<HTMLCanvasElement | null>(null);
const viewport = ref<HTMLElement | null>(null);
const fileInput = shallowRef<InstanceType<typeof Input> | null>(null);
const passwordInput = shallowRef<InstanceType<typeof Input> | null>(null);
const state = shallowRef<PdfState | null>(null);
const filename = ref('strata-field-guide.pdf');
const pageInput = ref<string | number>(1);
const zoomInput = ref<string | number>(100);
const password = ref('');
const error = ref('');
const notice = ref('');
const extracting = ref(false);
const downloading = ref(false);
const extractedText = ref<string | null>(null);
const textPage = ref(0);
const isLockedSample = ref(false);
const downloads = new Map<string, number>();
let engine: PdfEngine | null = null;
let source: PdfSource = sampleUrl;
let generation = 0;
let textRevision = 0;

const ready = computed(() => state.value?.ready === true);
const viewStatus = computed(() => {
    const current = state.value;

    if (!current && error.value) {
        return 'Unable to open this PDF';
    }

    if (!current || current.loading) {
        return current?.loadedPercent === null || !current
            ? 'Loading PDF…'
            : `Loading PDF… ${current.loadedPercent}%`;
    }

    if (current.passwordRequired) {
        return 'Password required';
    }

    if (current.status === 'error') {
        return 'Unable to open this PDF';
    }

    if (current.renderFailed) {
        return `Page ${current.pageNumber} could not be rendered`;
    }

    return current.rendering
        ? `Rendering page ${current.pageNumber}…`
        : `Page ${current.renderedPageNumber} of ${current.pageCount} · ${current.zoomPercent}% · ${current.rotation}° rotation`;
});

watch(
    () => state.value?.pageNumber,
    (page) => {
        pageInput.value = page ?? 1;
        textRevision++;
        extracting.value = false;
        extractedText.value = null;
        textPage.value = 0;
        viewport.value?.scrollTo(0, 0);
    },
);
watch(
    () => state.value?.zoomPercent,
    (zoom) => {
        zoomInput.value = zoom ?? 100;
    },
);
watch(
    () => state.value?.passwordRequired,
    async (required) => {
        if (!required) {
            return;
        }

        await nextTick();

        if (state.value?.passwordRequired) {
            passwordInput.value?.$el.focus();
        }
    },
);

onMounted(() => void loadDocument());
onBeforeUnmount(() => {
    generation++;
    textRevision++;
    void engine?.destroy();
    engine = null;

    for (const [url, timer] of downloads) {
        window.clearTimeout(timer);
        URL.revokeObjectURL(url);
    }

    downloads.clear();
});

async function loadDocument(
    nextSource: PdfSource = source,
    name = filename.value,
): Promise<void> {
    const request = ++generation;
    const previous = engine;
    engine = null;
    state.value = null;
    source = nextSource;
    filename.value = name;
    isLockedSample.value = nextSource === lockedSampleUrl;
    error.value = '';
    notice.value = '';
    password.value = '';
    downloading.value = false;
    extractedText.value = null;
    extracting.value = false;
    textRevision++;

    try {
        await previous?.destroy();

        if (request !== generation || !surface.value || !viewport.value) {
            return;
        }

        viewport.value.scrollTo(0, 0);
        engine = createPdf(surface.value, {
            source: nextSource,
            viewport: viewport.value,
            fit: 'page',
            onChange(next) {
                if (request === generation) {
                    state.value = next;
                }
            },
            onError(failure) {
                if (request === generation) {
                    error.value = failure.message;
                }
            },
        });
        state.value = engine.getState();
    } catch {
        if (request === generation) {
            error.value =
                'The PDF viewer could not be initialized. Try opening the document again.';
        }
    }
}

function openDocument(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
        return;
    }

    if (
        !file.size ||
        (file.type !== 'application/pdf' &&
            !file.name.toLowerCase().endsWith('.pdf'))
    ) {
        error.value =
            'Choose a non-empty PDF file. The current document has been kept.';

        return;
    }

    void loadDocument(file, file.name);
}

function setPageNumber(): void {
    const value = Number(pageInput.value);
    pageInput.value = state.value?.pageNumber ?? 1;

    if (!ready.value) {
        return;
    }

    if (
        !Number.isInteger(value) ||
        value < 1 ||
        value > (state.value?.pageCount ?? 0)
    ) {
        error.value = `Choose a page between 1 and ${state.value?.pageCount}.`;

        return;
    }

    error.value = '';
    engine?.setPage(value);
}

function setZoomPercent(): void {
    const value = Number(zoomInput.value);
    zoomInput.value = state.value?.zoomPercent ?? 100;

    if (!ready.value) {
        return;
    }

    if (!Number.isFinite(value) || value < 10 || value > 800) {
        error.value =
            'Choose a zoom between 10% and 800%. The previous zoom has been kept.';

        return;
    }

    error.value = '';
    engine?.setZoom(value / 100);
}

function setFit(event: Event): void {
    engine?.setFit((event.target as HTMLSelectElement).value as PdfFit);
}

function applyPassword(): void {
    error.value = '';
    engine?.setPassword(password.value);
    password.value = '';
}

async function retryRender(): Promise<void> {
    error.value = '';
    await engine?.applyRender();
}

async function collectText(): Promise<void> {
    const current = engine;
    const page = state.value?.pageNumber;

    if (!current || !page || !ready.value || extracting.value) {
        return;
    }

    const request = ++textRevision;
    extracting.value = true;
    error.value = '';
    const text = await current.collectPageText(page);

    if (
        current !== engine ||
        request !== textRevision ||
        page !== state.value?.pageNumber
    ) {
        return;
    }

    extracting.value = false;
    extractedText.value = text;
    textPage.value = page;
}

async function saveDocument(): Promise<void> {
    const current = engine;

    if (!current || !ready.value || downloading.value) {
        return;
    }

    downloading.value = true;
    error.value = '';

    try {
        const blob = await current.createDownload();

        if (!blob || current !== engine) {
            return;
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename.value;
        document.body.append(link);
        link.click();
        link.remove();
        downloads.set(
            url,
            window.setTimeout(() => {
                URL.revokeObjectURL(url);
                downloads.delete(url);
            }, 1000),
        );
        notice.value =
            'Original PDF download started. Zoom and rotation only change the view.';
    } catch {
        if (current === engine) {
            error.value = 'The PDF could not be downloaded. Please try again.';
        }
    } finally {
        if (current === engine) {
            downloading.value = false;
        }
    }
}

function handleViewerKeydown(event: KeyboardEvent): void {
    if (!ready.value || event.altKey || event.ctrlKey || event.metaKey) {
        return;
    }

    const actions: Record<string, () => unknown> = {
        ArrowLeft: () => engine?.setPreviousPage(),
        ArrowRight: () => engine?.setNextPage(),
        PageUp: () => engine?.setPreviousPage(),
        PageDown: () => engine?.setNextPage(),
        Home: () => engine?.setPage(1),
        End: () => engine?.setPage(state.value?.pageCount ?? 1),
        '+': () => engine?.zoomIn(),
        '=': () => engine?.zoomIn(),
        '-': () => engine?.zoomOut(),
        '0': () => engine?.setFit('page'),
        r: () => engine?.rotateClockwise(),
        R: () => engine?.rotateCounterClockwise(),
    };
    const action = actions[event.key];

    if (action) {
        event.preventDefault();
        action();
    }
}
</script>

<template>
    <div class="w-full min-w-0 space-y-6 py-6">
        <Head title="PDF Viewer" />
        <ComponentHeader>
            <ComponentHeaderTitle>PDF Viewer</ComponentHeaderTitle>
            <ComponentHeaderDescription>
                Read, navigate, rotate, and extract text from a PDF. Open your
                own file or explore the sample document.
            </ComponentHeaderDescription>
        </ComponentHeader>

        <section
            class="min-w-0 overflow-hidden rounded-xl border border-border bg-surface"
            aria-label="PDF viewer"
        >
            <div
                class="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4"
            >
                <div class="flex min-w-0 flex-1 items-center gap-3">
                    <FileText
                        class="size-5 shrink-0 text-foreground-muted"
                        aria-hidden="true"
                    />
                    <div class="min-w-0">
                        <p
                            class="truncate text-sm font-medium"
                            :title="filename"
                        >
                            {{ filename }}
                        </p>
                        <p class="text-xs text-foreground-muted">
                            Your files stay in this browser.
                        </p>
                    </div>
                </div>
                <div class="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        @click="
                            loadDocument(sampleUrl, 'strata-field-guide.pdf')
                        "
                        >Sample</Button
                    >
                    <Button
                        variant="outline"
                        @click="
                            loadDocument(
                                lockedSampleUrl,
                                'strata-field-guide-locked.pdf',
                            )
                        "
                    >
                        <LockKeyhole aria-hidden="true" /> Password sample
                    </Button>
                    <Button @click="fileInput?.$el.click()"
                        ><FolderOpen aria-hidden="true" /> Open PDF</Button
                    >
                    <Input
                        ref="fileInput"
                        type="file"
                        accept="application/pdf,.pdf"
                        aria-label="Open a PDF file"
                        class="hidden"
                        @change="openDocument"
                    />
                </div>
            </div>

            <div
                class="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border p-3"
            >
                <div class="flex flex-wrap items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="First page"
                        title="First page"
                        :disabled="!state?.canPreviousPage"
                        @click="engine?.setPage(1)"
                        ><ChevronsLeft aria-hidden="true"
                    /></Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Previous page"
                        title="Previous page"
                        :disabled="!state?.canPreviousPage"
                        @click="engine?.setPreviousPage()"
                        ><ChevronLeft aria-hidden="true"
                    /></Button>
                    <Label for="pdf-page" class="sr-only">Page number</Label>
                    <Input
                        id="pdf-page"
                        v-model="pageInput"
                        type="number"
                        min="1"
                        :max="state?.pageCount || 1"
                        step="1"
                        class="w-16 text-center"
                        :disabled="!ready"
                        @change="setPageNumber"
                        @keydown.enter.prevent="setPageNumber"
                    />
                    <span
                        class="px-1 text-sm whitespace-nowrap text-foreground-muted"
                        >/ {{ state?.pageCount || '—' }}</span
                    >
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Next page"
                        title="Next page"
                        :disabled="!state?.canNextPage"
                        @click="engine?.setNextPage()"
                        ><ChevronRight aria-hidden="true"
                    /></Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Last page"
                        title="Last page"
                        :disabled="!state?.canNextPage"
                        @click="engine?.setPage(state?.pageCount ?? 1)"
                        ><ChevronsRight aria-hidden="true"
                    /></Button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Zoom out"
                        title="Zoom out"
                        :disabled="!ready || !state?.canZoomOut"
                        @click="engine?.zoomOut()"
                        ><Minus aria-hidden="true"
                    /></Button>
                    <Label for="pdf-zoom" class="sr-only">Zoom percent</Label>
                    <div class="flex items-center gap-1">
                        <Input
                            id="pdf-zoom"
                            v-model="zoomInput"
                            type="number"
                            min="10"
                            max="800"
                            step="1"
                            class="w-20 text-center"
                            :disabled="!ready"
                            @change="setZoomPercent"
                            @keydown.enter.prevent="setZoomPercent"
                        />
                        <span class="text-xs text-foreground-muted">%</span>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Zoom in"
                        title="Zoom in"
                        :disabled="!ready || !state?.canZoomIn"
                        @click="engine?.zoomIn()"
                        ><Plus aria-hidden="true"
                    /></Button>
                    <NativeSelect
                        aria-label="Page fit"
                        :model-value="state?.fit ?? 'page'"
                        :disabled="!ready"
                        @change="setFit"
                    >
                        <NativeSelectOption value="page"
                            >Fit page</NativeSelectOption
                        >
                        <NativeSelectOption value="width"
                            >Fit width</NativeSelectOption
                        >
                        <NativeSelectOption value="none"
                            >Custom zoom</NativeSelectOption
                        >
                    </NativeSelect>
                </div>
                <div class="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Rotate left"
                        title="Rotate left"
                        :disabled="!ready"
                        @click="engine?.rotateCounterClockwise()"
                        ><RotateCcw aria-hidden="true"
                    /></Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Rotate right"
                        title="Rotate right"
                        :disabled="!ready"
                        @click="engine?.rotateClockwise()"
                        ><RotateCw aria-hidden="true"
                    /></Button>
                </div>
                <div class="flex flex-wrap gap-2 lg:ml-auto">
                    <Button
                        variant="outline"
                        :disabled="!ready || extracting"
                        @click="collectText"
                        ><FileText aria-hidden="true" />
                        {{
                            extracting ? 'Reading…' : 'Extract page text'
                        }}</Button
                    >
                    <Button
                        variant="outline"
                        :disabled="!ready || downloading"
                        @click="saveDocument"
                        ><ArrowDownToLine aria-hidden="true" />
                        {{
                            downloading ? 'Preparing…' : 'Download PDF'
                        }}</Button
                    >
                </div>
            </div>

            <div
                v-if="error"
                role="alert"
                class="flex flex-wrap items-center gap-3 border-b border-border bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
                <p class="min-w-0 flex-1">{{ error }}</p>
                <Button
                    v-if="state?.renderFailed"
                    variant="outline"
                    size="sm"
                    @click="retryRender"
                    >Retry page</Button
                >
                <Button
                    v-else-if="!ready && !state?.passwordRequired"
                    variant="outline"
                    size="sm"
                    @click="loadDocument()"
                    >Try again</Button
                >
                <Button variant="ghost" size="sm" @click="error = ''"
                    >Dismiss</Button
                >
            </div>

            <div class="relative">
                <div
                    ref="viewport"
                    class="h-[65svh] max-h-[900px] min-h-80 overflow-auto bg-background/60 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    style="scrollbar-gutter: stable"
                    role="region"
                    aria-label="PDF page viewer"
                    aria-describedby="pdf-shortcuts"
                    :aria-busy="!state || state.loading || state.rendering"
                    tabindex="0"
                    @keydown="handleViewerKeydown"
                >
                    <div
                        class="grid min-h-full w-max min-w-full place-items-center"
                    >
                        <canvas
                            ref="surface"
                            v-show="ready && state?.renderedPageNumber"
                            class="block shrink-0 bg-white shadow-lg"
                            role="img"
                            :aria-label="`PDF page ${state?.renderedPageNumber ?? 0} of ${state?.pageCount ?? 0}. Use Extract page text for a text version.`"
                            >Use Extract page text to read the embedded
                            text.</canvas
                        >
                    </div>
                </div>
                <div
                    v-if="state?.passwordRequired"
                    class="absolute inset-0 flex items-center justify-center overflow-auto bg-background/90 p-4"
                >
                    <form
                        class="w-full max-w-sm space-y-4 rounded-xl border border-border bg-surface p-5 shadow-raised"
                        @submit.prevent="applyPassword"
                    >
                        <LockKeyhole
                            class="size-6 text-foreground-muted"
                            aria-hidden="true"
                        />
                        <div>
                            <h2 class="text-base font-medium">
                                This PDF is protected
                            </h2>
                            <p class="mt-1 text-sm text-foreground-muted">
                                Enter its password to continue.
                            </p>
                            <p
                                v-if="isLockedSample"
                                class="mt-2 text-sm text-foreground-muted"
                            >
                                Sample password:
                                <code class="font-mono text-foreground"
                                    >strata</code
                                >
                            </p>
                        </div>
                        <div class="space-y-2">
                            <Label for="pdf-password">PDF password</Label>
                            <Input
                                id="pdf-password"
                                ref="passwordInput"
                                v-model="password"
                                type="password"
                                autocomplete="off"
                                :aria-invalid="state.passwordIncorrect"
                                :aria-describedby="
                                    state.passwordIncorrect
                                        ? 'pdf-password-error'
                                        : undefined
                                "
                            />
                            <p
                                v-if="state.passwordIncorrect"
                                id="pdf-password-error"
                                role="alert"
                                class="text-sm text-destructive"
                            >
                                That password is incorrect. Try again.
                            </p>
                        </div>
                        <Button type="submit" class="w-full">Unlock PDF</Button>
                    </form>
                </div>
                <div
                    v-else-if="
                        !state || state.loading || state.status === 'error'
                    "
                    class="pointer-events-none absolute inset-0 flex items-center justify-center p-6"
                >
                    <p
                        class="text-center text-sm text-foreground-muted"
                        :class="{
                            'animate-pulse motion-reduce:animate-none':
                                !state || state.loading,
                        }"
                    >
                        {{ viewStatus }}
                    </p>
                </div>
            </div>

            <div
                class="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-foreground-muted"
            >
                <p role="status" aria-live="polite">{{ viewStatus }}</p>
                <p v-if="state?.width && state?.height">
                    {{ Math.round(state.width) }} ×
                    {{ Math.round(state.height) }} px
                </p>
            </div>
        </section>

        <p v-if="notice" role="status" class="text-sm text-foreground-muted">
            {{ notice }}
        </p>
        <section
            v-if="extractedText !== null"
            class="space-y-3 rounded-xl border border-border bg-surface p-4"
            aria-labelledby="pdf-text-title"
        >
            <div class="flex items-center justify-between gap-3">
                <h2 id="pdf-text-title" class="text-sm font-medium">
                    Text from page {{ textPage }}
                </h2>
                <Button variant="ghost" size="sm" @click="extractedText = null"
                    >Close text</Button
                >
            </div>
            <Textarea
                v-if="extractedText"
                :model-value="extractedText"
                readonly
                aria-label="Extracted page text"
                class="max-h-80 min-h-40 font-mono text-sm"
            />
            <p v-else class="text-sm text-foreground-muted">
                This page has no embedded text. Scanned pages need OCR, which
                this viewer does not provide.
            </p>
        </section>
        <p id="pdf-shortcuts" class="text-xs leading-6 text-foreground-muted">
            Focus the page viewer for keyboard controls: ← / → or Page Up / Page
            Down to navigate, Home / End for the first / last page, + / − to
            zoom, 0 to fit the page, R to rotate right, Shift + R to rotate
            left. Scroll to explore a zoomed page.
        </p>
    </div>
</template>
