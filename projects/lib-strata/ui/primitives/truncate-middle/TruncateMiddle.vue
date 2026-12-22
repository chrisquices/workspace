<script lang="ts">
const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, {
            granularity: "grapheme",
        })
    : undefined;
const resizeCallbacks = new WeakMap<Element, () => void>();
let sharedResizeObserver: ResizeObserver | undefined;
let context: CanvasRenderingContext2D | null = null;

function observeWidth(target: HTMLElement, callback: () => void, optimize: boolean): () => void {
    if (!optimize) {
        const observer = new ResizeObserver(callback);

        observer.observe(target);

        return function () {
            observer.disconnect();
        };
    }

    const observer = sharedResizeObserver ??= new ResizeObserver(function (entries) {
        for (const entry of entries) {
            resizeCallbacks.get(entry.target)?.();
        }
    });

    resizeCallbacks.set(target, callback);
    observer.observe(target);

    return function () {
        observer.unobserve(target);
        resizeCallbacks.delete(target);
    };
}
</script>

<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { Primitive } from "reka-ui";
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch } from "vue";
import { cn } from "../../utils.js";

export interface Props extends PrimitiveProps {
    class?: HTMLAttributes["class"]
    endLength?: number
    optimize?: boolean
}

const props = withDefaults(defineProps<Props>(), {
    as: "span",
    endLength: 8,
    optimize: false,
});

const element = ref<HTMLElement | { $el?: Element } | null>(null);
const source = ref<HTMLElement | null>(null);
const sizer = ref<HTMLElement | null>(null);
const fullText = ref("");
const measuredText = ref("");
const characters = computed(function () {
    if (!segmenter) {
        return Array.from(fullText.value);
    }

    return Array.from(
        segmenter.segment(fullText.value),
        function (part) {
            return part.segment;
        },
    );
});

const safeEndLength = computed(function () {
    const length = Number.isFinite(props.endLength) ? Math.floor(props.endLength) : 0;

    return Math.max(length, 0);
});

let stopObserving: (() => void) | undefined;

function getElement() {
    const current = element.value;

    if (current instanceof HTMLElement) {
        return current;
    }

    if (current?.$el instanceof HTMLElement) {
        return current.$el;
    }

    return null;
}

function recompute() {
    const target = getElement();

    if (!target) {
        return;
    }

    // Canvas metrics can differ from the rendered width of a snugly fitted label.
    if (!fullText.value || (sizer.value && sizer.value.scrollWidth <= sizer.value.clientWidth)) {
        measuredText.value = fullText.value;
        return;
    }

    const view = target.ownerDocument.defaultView;

    if (!view) {
        return;
    }

    const style = view.getComputedStyle(target);
    const horizontalPadding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const available = target.clientWidth - horizontalPadding;

    context ??= target.ownerDocument
        .createElement("canvas")
        .getContext("2d");

    if (!context) {
        measuredText.value = fullText.value;
        return;
    }

    const canvas = context;

    canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const letterSpacing = parseFloat(style.letterSpacing) || 0;
    const supportsLetterSpacing = "letterSpacing" in canvas;

    if (supportsLetterSpacing) {
        canvas.letterSpacing = `${letterSpacing}px`;
    }

    function fits(text: string, length: number): boolean {
        const spacing = supportsLetterSpacing ? 0 : letterSpacing * length;

        return canvas.measureText(text).width + spacing <= available;
    }

    const text = characters.value;

    function label(headLength: number, tailLength: number): string {
        const head = text
            .slice(0, headLength)
            .join("");
        const tail = text
            .slice(text.length - tailLength)
            .join("");

        return `${head}…${tail}`;
    }

    function largestHeadLength(minimum: number, maximum: number, tailLength: number): number {
        let low = minimum;
        let high = maximum;
        let best = minimum;

        while (low <= high) {
            const middle = Math.floor((low + high) / 2);

            if (fits(label(middle, tailLength), middle + tailLength + 1)) {
                best = middle;
                low = middle + 1;
            } else {
                high = middle - 1;
            }
        }

        return best;
    }

    const minimumHeadLength = Math.min(8, text.length - 1);

    if (!fits(label(minimumHeadLength, 0), minimumHeadLength + 1)) {
        const length = largestHeadLength(0, minimumHeadLength - 1, 0);

        measuredText.value = label(length, 0);
        return;
    }

    let tailLength = Math.min(safeEndLength.value, text.length - minimumHeadLength - 1);

    while (tailLength > 0 && !fits(label(minimumHeadLength, tailLength), minimumHeadLength + tailLength + 1)) {
        tailLength--;
    }

    const headLength = largestHeadLength(minimumHeadLength, text.length - tailLength - 1, tailLength);

    measuredText.value = label(headLength, tailLength);
}

function teardown() {
    stopObserving?.();

    stopObserving = undefined;
}

function syncText() {
    const nextText = source.value?.textContent?.trim() || "";

    if (nextText === fullText.value) {
        return false;
    }

    fullText.value = nextText;
    return true;
}

function connect() {
    teardown();

    const target = getElement();

    if (!target) {
        return;
    }

    void nextTick(recompute);
    stopObserving = observeWidth(target, recompute, props.optimize);

    void target.ownerDocument.fonts?.ready.then(recompute);
}

function refresh() {
    syncText();

    measuredText.value = fullText.value;

    connect();
}

onMounted(refresh);
onBeforeUnmount(teardown);
onUpdated(function () {
    if (syncText()) {
        void nextTick(recompute);
    }
});
watch(
    function () {
        return [props.endLength, props.optimize];
    },
    function () {
        measuredText.value = fullText.value;

        connect();
    },
);
</script>

<template>
    <Primitive
        ref="element"
        data-slot="truncate-middle"
        :as="as"
        :as-child="asChild"
        :title="fullText || undefined"
        :class="cn('inline-block min-w-0 w-full max-w-full overflow-hidden whitespace-nowrap align-bottom', props.class)"
    >
        <span ref="source" class="sr-only">
            <slot />
        </span>
        <span aria-hidden="true" class="relative block">

            <!-- Keep the full text's intrinsic width when the component sizes to its contents. -->
            <span ref="sizer" class="invisible block overflow-hidden whitespace-pre">{{ fullText }}</span>
            <span class="absolute inset-0 overflow-hidden text-ellipsis whitespace-pre">{{ measuredText || fullText }}</span>
        </span>
    </Primitive>
</template>
