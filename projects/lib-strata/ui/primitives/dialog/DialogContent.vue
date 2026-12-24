<script setup lang="ts">
import type { DialogContentEmits, DialogContentProps } from "reka-ui";
import type { CSSProperties, HTMLAttributes } from "vue";
import type { DraggableEngine, DraggableState } from "#headless/draggable/index.js";
import { createDraggable } from "#headless/draggable/index.js";
import { X } from "@lucide/vue";
import { reactiveOmit } from "@vueuse/core";
import { DialogContent, DialogPortal, useForwardPropsEmits } from "reka-ui";
import { computed, inject, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { cn } from "#ui/utils.js";
import { dialogProcessingKey } from "#ui/primitives/dialog/context.js";
import DialogClose from "#ui/primitives/dialog/DialogClose.vue";
import DialogOverlay from "#ui/primitives/dialog/DialogOverlay.vue";

defineOptions({
    inheritAttrs: false,
});

const props = withDefaults(defineProps<DialogContentProps & { class?: HTMLAttributes["class"], overlayClass?: HTMLAttributes["class"], showCloseButton?: boolean, snappable?: boolean }>(), {
    showCloseButton: true,
});
const emits = defineEmits<DialogContentEmits>();
const processing = inject(dialogProcessingKey, ref(false));

const delegatedProps = reactiveOmit(props, "class", "overlayClass", "snappable");

const forwarded = useForwardPropsEmits(delegatedProps, emits);

// region --- Window placement -----------------------------------------------------------------------------------------
let engine: DraggableEngine | undefined;
let origin = {
    left: 0,
    top: 0,
};
const placed = ref(false);
const windowState = shallowRef<DraggableState>();
const windowStyle = computed<CSSProperties | undefined>(() => {
    const state = windowState.value;

    if (!state) return;

    if (!placed.value) {
        return state.cursor ? { cursor: state.cursor } : undefined;
    }

    return {
        left: `${origin.left + state.x}px`,
        top: `${origin.top + state.y}px`,
        translate: "none",
        width: `${state.width}px`,
        height: `${state.height}px`,
        maxWidth: "none",
        maxHeight: "none",
        cursor: state.cursor || undefined,
    };
});

function releaseWindow() {
    engine?.destroy();

    engine = undefined;
    windowState.value = undefined;
    placed.value = false;
}

function prepareWindow(event: PointerEvent) {
    if (!props.snappable || processing.value || !event.isPrimary || placed.value) {
        return;
    }

    if (event.type === "pointerenter" ? engine : event.button !== 0) {
        return;
    }

    const element = event.currentTarget as HTMLElement;
    const header = element.querySelector<HTMLElement>("[data-slot=\"dialog-header\"]");

    if (!header) return;

    // Measure on interaction so the initial dialog keeps its natural content size.
    releaseWindow();

    const rect = element.getBoundingClientRect();

    origin = {
        left: rect.left,
        top: rect.top,
    };
    engine = createDraggable({
        element: element,
        config: {
            drag: {
                handle: header,
                bounds: "viewport",
            },
            resize: {
                enabled: true,
                edgeSize: 6,
                limits: {
                    minWidth: Math.min(192, rect.width),
                    minHeight: Math.min(80, rect.height),
                },
            },
            snap: {
                enabled: true,
            },
            events: {
                onChange(state) {
                    if (state.dragging || state.resizing) {
                        placed.value = true;
                    }

                    windowState.value = state;
                },
            },
        },
    });
}

watch(function () { return (props.snappable); }, function (enabled) { if (!enabled) releaseWindow(); });
watch(processing, function (busy) { if (engine) engine.config.enabled = !busy; });
onBeforeUnmount(releaseWindow);
// endregion

</script>

<template>
    <DialogPortal>
        <DialogOverlay :class="props.overlayClass" />
        <div
            v-if="windowState?.snapPreview"
            aria-hidden="true"
            class="pointer-events-none fixed z-50 rounded-lg border border-accent/60 bg-accent/10"
            :style="{ left: windowState.snapPreview.left + 'px', top: windowState.snapPreview.top + 'px', width: windowState.snapPreview.width + 'px', height: windowState.snapPreview.height + 'px' }"
        />
        <DialogContent
            data-slot="dialog-content"
            v-bind="{ ...$attrs, ...forwarded }"
            :style="windowStyle"
            @pointerenter="prepareWindow"
            @pointerdown.capture="prepareWindow"
            @close-auto-focus="releaseWindow"
            :class="
                cn(
                    'bg-popover noise-texture solid-surface text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-6 overflow-y-auto rounded-lg border border-border p-6 shadow-popover duration-200 sm:max-w-md',
                    processing && 'brightness-60',
                    snappable && 'data-[state=open]:zoom-in-100 [&_[data-slot=dialog-header]]:cursor-move [&_[data-slot=dialog-header]]:touch-none [&_[data-slot=dialog-header]]:select-none',
                    props.class,
                )"
        >
            <slot />

            <DialogClose
                v-if="showCloseButton"
                data-slot="dialog-close"
                class="ring-offset-popover border border-border bg-secondary p-0.5 focus:ring-ring data-[state=open]:bg-accent data-[state=open]:text-popover-foreground absolute top-6 right-6 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
            >
                <X />
                <span class="sr-only">Close</span>
            </DialogClose>
        </DialogContent>
    </DialogPortal>
</template>
