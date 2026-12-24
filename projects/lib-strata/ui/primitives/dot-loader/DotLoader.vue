<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { computed, ref, shallowRef, useId, watch } from "vue";
import { useResizeObserver } from "@vueuse/core";
import { createDotGrid, dotOpacity, subscribeDotLoader } from "#ui/primitives/dot-loader/animation.js";
import { cn } from "#ui/utils.js";

const props = withDefaults(defineProps<{
    animation?: "wave" | "breathe" | "ripple"
    class?: HTMLAttributes["class"]
    label?: string
}>(), {
    animation: "wave",
    label: "Loading",
});

const element = ref<SVGSVGElement | null>(null);
const ripplePatternId = useId();
const dots = shallowRef<ReturnType<typeof createDotGrid>>([]);
let circles: NodeListOf<SVGCircleElement> | undefined;
let lastPosition: number | undefined;

useResizeObserver(
    computed(() => props.animation === "ripple" ? null : element.value),
    function ([entry]) {
        const { width, height } = entry.contentRect;

        dots.value = createDotGrid(width, height);
    },
);

function paint(position: number) {
    lastPosition = position;
    const grid = dots.value;

    circles?.forEach(function (circle, index) {
        circle.setAttribute("opacity", dotOpacity(grid[index], position));
    });
}

watch(
    [element, dots, function () { return (props.animation); }],
    function () {

        // Refresh the node list after Vue renders the resized grid.
        circles = props.animation === "wave" ? element.value?.querySelectorAll("circle") : undefined;

        if (props.animation === "wave" && lastPosition !== undefined) {
            paint(lastPosition);
        }
    },
    {
        flush: "post",
    },
);

watch(
    [element, function () { return (props.animation); }],
    function ([svg, animation], _, onCleanup) {
        if (svg && animation === "wave") {
            onCleanup(subscribeDotLoader(svg, paint));
        }
    },
    {
        flush: "post",
    },
);
</script>

<template>
    <svg
        ref="element"
        data-slot="dot-loader"
        role="status"
        :aria-label="props.label"
        :class="cn('pointer-events-none absolute inset-0 block size-full text-foreground', props.class)"
    >
        <defs v-if="props.animation === 'ripple'">
            <pattern :id="ripplePatternId" patternUnits="userSpaceOnUse" width="10" height="10">
                <circle cx="5" cy="5" r="0.85" fill="currentColor" opacity="0.5" />
            </pattern>
        </defs>
        <rect v-if="props.animation === 'ripple'" class="dot-loader-ripple" width="100%" height="100%" :fill="`url(#${ripplePatternId})`" />
        <g v-else :class="`dot-loader-${props.animation}`">
            <circle v-for="(dot, index) in dots" :key="index" :cx="dot.cx" :cy="dot.cy" r="0.5" fill="currentColor" :opacity="props.animation === 'wave' ? 0 : dot.strength" />
        </g>
    </svg>
</template>

<style scoped>
@property --dot-loader-ripple-radius {
    syntax: "<percentage>";
    inherits: false;
    initial-value: 0%;
}

.dot-loader-breathe {
    opacity: 0.5;
}

@media (prefers-reduced-motion: no-preference) {
    .dot-loader-breathe {
        animation: dot-loader-breathe 4s ease-in-out infinite;
    }

    .dot-loader-ripple {
        mask-image: repeating-radial-gradient(circle farthest-corner at center,
      rgb(0 0 0 / 14%) calc(var(--dot-loader-ripple-radius) - 16%),
      black var(--dot-loader-ripple-radius),
      rgb(0 0 0 / 14%) calc(var(--dot-loader-ripple-radius) + 16%) calc(var(--dot-loader-ripple-radius) + 72%));
        animation: dot-loader-ripple 2s linear infinite;
    }
}

@keyframes dot-loader-ripple {
    from {
        --dot-loader-ripple-radius: -16%;
    }

    to {
        --dot-loader-ripple-radius: 72%;
    }
}

@keyframes dot-loader-breathe {
    0%, 100% {
        opacity: 0.25;
    }

    50% {
        opacity: 0.75;
    }
}
</style>
