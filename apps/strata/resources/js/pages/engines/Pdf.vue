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

const pdfEngine = createPdf({
    canvas: document.querySelector<HTMLCanvasElement>('#pdf-canvas')!, // Required, No Default, Canvas onto which PDF pages are rendered.
    config: {
        viewport: document.querySelector<HTMLElement>('#pdf-viewport')!, // Optional, Default: canvas.parentElement ?? null, Container used for fitting, scroll resets, and keyboard shortcuts; required when initialFit is 'width' or 'page'.
        source: 'https://documents.example.com/reports/2026-quarterly-report.pdf', // Required, No Default, PDF source; accepts a URL string, Uint8Array, ArrayBuffer, or Blob/File.
        initialPage: 3, // Optional, Default: 1, Starting page as a positive integer; values beyond the document's page count resolve to its last page.
        initialZoom: 1.25, // Optional, Default: 1, Starting zoom factor where 1 = 100%; constrained by the zoom limits and recalculated when fitting is enabled.
        minZoom: 0.25, // Optional, Default: 0.1, Smallest permitted zoom factor; 0.25 = 25%; must be positive and no greater than maxZoom.
        maxZoom: 4, // Optional, Default: 8, Largest permitted zoom factor; 4 = 400%; must be positive and no smaller than minZoom.
        zoomStep: 1.2, // Optional, Default: 1.25, Factor used to multiply zoom when zooming in and divide it when zooming out; must be greater than 1.
        initialRotation: 0, // Optional, Default: 0, Starting rotation added to the PDF page's own rotation; accepts multiples of 90 degrees, including negative values.
        initialFit: 'page', // Optional, Default: 'none', Starting fit mode: 'none' uses the zoom factor, 'width' fits the viewport width, and 'page' fits the whole page.
        keyboardShortcuts: true, // Optional, Default: true, Enables navigation, zoom, fitting, and rotation shortcuts within the viewport, or canvas when no viewport exists.
        password: 'quarterly-report-2026', // Optional, No Default, Password supplied when opening an encrypted PDF; missing or incorrect passwords are exposed through engine state.
        httpHeaders: {
            // Optional, No Default, Additional HTTP headers for URL sources; header values must be strings.
            Accept: 'application/pdf',
            Authorization: 'Bearer example-document-access-token',
        },
        withCredentials: true, // Optional, Default: false, Uses credential mode 'include' for URL requests when true and 'same-origin' when false; browser and server restrictions still apply.
        pixelRatio: 2, // Optional, Default: the canvas window's devicePixelRatio or 1, Positive rendering-density factor; 2 draws twice as many pixels per dimension without enlarging the visible page.
        maxCanvasPixels: 16_777_216, // Optional, Default: 16_777_216, Positive integer limiting bitmap width times height; the engine reduces rendering density when necessary to stay within this budget.
        onChange(next) {
            // Optional, No Default, Receives the complete engine state whenever it changes.
            console.log('PDF state:', next);
        },
        onError(failure) {
            // Optional, No Default, Receives runtime failures with an id, readable message, and metadata.
            console.error(
                'PDF error:',
                failure.id,
                failure.message,
                failure.metadata,
            );
        },
    },
});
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
                        @change="
                            engine?.setFit(
                                ($event.target as HTMLSelectElement)
                                    .value as PdfFit,
                            )
                        "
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
                        :disabled="!ready || state?.extracting"
                        @click="engine?.collectText()"
                        ><FileText aria-hidden="true" />
                        {{
                            state?.extracting ? 'Reading…' : 'Extract page text'
                        }}</Button
                    >
                    <Button
                        variant="outline"
                        :disabled="!ready || state?.downloading"
                        @click="engine?.saveDocument(filename)"
                        ><ArrowDownToLine aria-hidden="true" />
                        {{
                            state?.downloading ? 'Preparing…' : 'Download PDF'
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
                    @click="
                        error = '';
                        engine?.applyRender();
                    "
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

        <section
            v-if="state && state.extractedText !== null"
            class="space-y-3 rounded-xl border border-border bg-surface p-4"
            aria-labelledby="pdf-text-title"
        >
            <div class="flex items-center justify-between gap-3">
                <h2 id="pdf-text-title" class="text-sm font-medium">
                    Text from page {{ state.textPageNumber }}
                </h2>
                <Button variant="ghost" size="sm" @click="engine?.clearText()"
                    >Close text</Button
                >
            </div>
            <Textarea
                v-if="state.extractedText"
                :model-value="state.extractedText"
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
