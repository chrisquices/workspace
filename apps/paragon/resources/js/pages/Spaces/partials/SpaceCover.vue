<script setup lang="ts">
defineProps<{ motif: number }>();
</script>

<template>
    <svg viewBox="0 0 480 160" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" aria-hidden="true">
        <g v-if="motif === 0">
            <circle cx="350" cy="63" r="37" fill="currentColor" stroke="none" opacity=".8" />
            <path
                v-for="i in 34"
                :key="i"
                :d="`M-10 ${90 + i * 3} Q90 ${-42 + i * 6} 220 ${70 + i * 3} T500 ${36 + i * 5} V220 H-10Z`"
                fill="var(--shade)"
                :stroke-opacity="1 - i / 40" />
        </g>
        <g v-else-if="motif === 1">
            <ellipse
                v-for="i in 42"
                :key="i"
                cx="260" cy="80" rx="180" ry="52"
                :transform="`rotate(${i * 2.1 - 53} 260 80) translate(${i * 2 - 40} 0)`"
                :stroke-opacity=".24 + i / 80" />
        </g>
        <g v-else-if="motif === 2">
            <path
                v-for="i in 30"
                :key="i"
                d="M-20 80 86 19 199 84 333 7 503 105"
                :transform="`translate(0 ${i * 6 - 55})`"
                :stroke-opacity="1 - i / 36" />
        </g>
        <g v-else-if="motif === 3" stroke-linecap="round" stroke-width="3">
            <path
                v-for="i in 80"
                :key="i"
                :d="`M${i * 6} 80 v${3 + 72 * Math.sin(i / 13) ** 2 * Math.sin(i / 3) ** 2}`"
                :transform="`translate(0 ${-1.5 - 36 * Math.sin(i / 13) ** 2 * Math.sin(i / 3) ** 2})`"
                :stroke-opacity=".4 + .5 * Math.cos(i / 14) ** 2" />
        </g>
        <g v-else-if="motif === 4">
            <rect
                v-for="i in 36"
                :key="i"
                x="100" y="8" width="180" height="144" rx="14"
                :transform="`translate(${i * 4} 0) rotate(${i * 2 - 36} 190 80)`"
                :stroke-opacity=".18 + i / 50" />
        </g>
        <g v-else>
            <path
                v-for="i in 38"
                :key="i"
                :d="`M-10 ${i * 5} C120 ${-80 + i * 3} 140 ${280 - i * 7} 238 ${142 - i * 3} S340 ${i * 7 - 90} 490 ${i * 3 + 35}`"
                :stroke-opacity=".25 + i / 55" />
        </g>
    </svg>
</template>

<style scoped>
svg {
    background: radial-gradient(ellipse at 65% 18%, color-mix(in oklch, var(--ink) 38%, var(--shade)), var(--shade) 85%);
    color: var(--ink);
}
</style>
