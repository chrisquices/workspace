<script setup lang="ts">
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
    RotateCw
} from '@lucide/vue';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    watch
} from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import {
    NativeSelect,
    NativeSelectOption
} from 'workspace-packages/ui/native-select';
import { Textarea } from 'workspace-packages/ui/textarea';
import { createPdf } from 'workspace-packages/ui-engines/pdf';
import type {
    PdfEngine,
    PdfFit,
    PdfSource,
    PdfState
} from 'workspace-packages/ui-engines/pdf';
import ComponentHeader from '@/components/catalog/ComponentHeader.vue';
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue';
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue';
import lockedSampleUrl from '../../../assets/strata-field-guide-locked.pdf?url';
import sampleUrl from '../../../assets/strata-field-guide.pdf?url';

const pdfCanvas = ref<HTMLCanvasElement | null>(null);
const pdfViewport = ref<HTMLElement | null>(null);
let pdfEngine: PdfEngine | null = null;

onMounted(function() {
    if (!pdfCanvas.value || !pdfViewport.value) return;

    pdfEngine = createPdf({
        element: pdfCanvas.value, // Required, No Default, Canvas onto which PDF pages are rendered.
        config: {
            viewport: pdfViewport.value, // Optional, Default: element.parentElement ?? null, Container used for fitting, scroll resets, and keyboard shortcuts; required when initialFit is 'width' or 'page'.
            source: sampleUrl, // Required, No Default, PDF source; accepts a URL string, Uint8Array, ArrayBuffer, or Blob/File.
            initialPage: 1, // Optional, Default: 1, Starting page as a positive integer; values beyond the document's page count resolve to its last page.
            initialZoom: 1.25, // Optional, Default: 1, Starting zoom factor where 1 = 100%; constrained by the zoom limits and recalculated when fitting is enabled.
            minZoom: 0.25, // Optional, Default: 0.1, Smallest permitted zoom factor; 0.25 = 25%; must be positive and no greater than maxZoom.
            maxZoom: 4, // Optional, Default: 8, Largest permitted zoom factor; 4 = 400%; must be positive and no smaller than minZoom.
            zoomStep: 1.2, // Optional, Default: 1.25, Factor used to multiply zoom when zooming in and divide it when zooming out; must be greater than 1.
            initialRotation: 0, // Optional, Default: 0, Starting rotation added to the PDF page's own rotation; accepts multiples of 90 degrees, including negative values.
            initialFit: 'page', // Optional, Default: 'none', Starting fit mode: 'none' uses the zoom factor, 'width' fits the viewport width, and 'page' fits the whole page.
            keyboardShortcuts: true, // Optional, Default: true, Enables navigation, zoom, fitting, and rotation shortcuts within the viewport, or canvas when no viewport exists.
            password: undefined, // Optional, No Default, Password for encrypted PDFs; missing or incorrect passwords are reported in engine state.
            httpHeaders: {}, // Optional, No Default, Additional HTTP headers for URL sources; header values must be strings.
            withCredentials: false, // Optional, Default: false, Uses credential mode 'include' for URL requests when true and 'same-origin' when false; browser and server restrictions still apply.
            pixelRatio: 2, // Optional, Default: the canvas window's devicePixelRatio or 1, Positive rendering-density factor; 2 draws twice as many pixels per dimension without enlarging the visible page.
            maxCanvasPixels: 16_777_216, // Optional, Default: 16_777_216, Positive integer limiting bitmap width times height; the engine reduces rendering density when necessary to stay within this budget.
            onChange(next) {
                // Optional, No Default, Receives the complete engine state whenever it changes.
                console.log('PDF state:', next);
            },
            onError(failure) {
                // Optional, No Default, Receives runtime failures with an id, readable message, and metadata.
                console.error(`Error: ${failure.id} - ${failure.message}. ${failure.metadata}`);
            }
        }
    });
});

onBeforeUnmount(function() {
    void pdfEngine?.destroy();
});
</script>

<template>
    <div class="w-full min-w-0 space-y-6 py-6">
        <ComponentHeader>
            <ComponentHeaderTitle>PDF Viewer</ComponentHeaderTitle>
            <ComponentHeaderDescription>
                Read, navigate, rotate, and extract text from a PDF. Open your
                own file or explore the sample document.
            </ComponentHeaderDescription>
        </ComponentHeader>

        <div ref="pdfViewport" class="h-[70vh] overflow-auto">
            <canvas ref="pdfCanvas" class="block" />
        </div>
    </div>
</template>
