<script setup lang="ts">
import { Card, CardContent } from 'escore-packages/ui/card';
import { Caption } from 'escore-packages/ui/caption';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'escore-packages/ui/empty';
import type { PortfolioAllocationsProps } from '@/types';

const props = defineProps<PortfolioAllocationsProps>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const allocationColorLevels = [
    100,
    80,
    60,
    40,
    20,
    90,
    70,
    50,
    30,
    10
] as const;

const allocationColors = allocationColorLevels.map((opacity) => {
    return `oklch(from var(--secondary-foreground) l c h / ${opacity}%)`;
});

function allocationColor(index: number) {

    // Accent Palette
    return allocationColors[index % allocationColors.length];

}
// endregion
</script>

<template>

    <!-- Portfolio Allocations -->
    <Card class="pt-0">
        <CardContent v-if="props.allocations.items.length" class="grid grid-cols-1 gap-6 sm:grid-cols-2">

            <section class="space-y-3 pt-6">
                <Caption>HOLDINGS BY VALUE</Caption>

                <div class="flex h-5 gap-0.5 overflow-hidden rounded-2xl">
                    <div v-for="(allocation, index) in props.allocations.items" :key="`value-bar-${allocation.security.uid}`"
                         :style="{ backgroundColor: allocationColor(index), flexBasis: '0%', flexGrow: allocation.valuePercentage }" class="min-w-0" />
                </div>

                <div class="flex flex-wrap gap-x-6">
                    <div v-for="(allocation, index) in props.allocations.items" :key="`value-legend-${allocation.security.uid}`" class="flex items-center gap-2">
                        <span :style="{ backgroundColor: allocationColor(index) }" class="size-3 shrink-0 rounded-[2px]" />
                        <span class="font-mono text-xs font-semibold">{{ allocation.security.ticker }}</span>
                        <span class="font-mono text-xs text-foreground-muted">{{ allocation.valuePercentageFormatted ?? '—' }}</span>
                    </div>
                </div>
            </section>

            <section class="space-y-3 pt-6">
                <Caption>HOLDINGS BY INCOME</Caption>

                <div class="flex h-5 gap-0.5 overflow-hidden rounded-2xl">
                    <div v-for="(allocation, index) in props.allocations.items" :key="`income-bar-${allocation.security.uid}`"
                         :style="{ backgroundColor: allocationColor(index), flexBasis: '0%', flexGrow: allocation.incomePercentage }" class="min-w-0" />
                </div>

                <div class="flex flex-wrap gap-x-6">
                    <div v-for="(allocation, index) in props.allocations.items" :key="`income-legend-${allocation.security.uid}`" class="flex items-center gap-2">
                        <span :style="{ backgroundColor: allocationColor(index) }" class="size-3 shrink-0 rounded-[2px]" />
                        <span class="font-mono text-xs font-semibold">{{ allocation.security.ticker }}</span>
                        <span class="font-mono text-xs text-foreground-muted">{{ allocation.incomePercentageFormatted ?? '—' }}</span>
                    </div>
                </div>
            </section>
        </CardContent>

        <CardContent v-else>

            <!-- Allocation data unavailable -->
            <Empty>
                <EmptyHeader>
                    <EmptyTitle>Allocation data unavailable</EmptyTitle>
                    <EmptyDescription>Add holdings to see how portfolio value and income are allocated.</EmptyDescription>
                </EmptyHeader>
            </Empty>
        </CardContent>
    </Card>
</template>
