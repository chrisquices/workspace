<script setup lang="ts">
import { Card, CardContent } from 'escore-packages/ui/card';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
interface Projection {
    month: string;
    value: string;
    heightClass: string;
}

const props = defineProps<{
    projections: Projection[];
}>();
// endregion
</script>

<template>

    <!-- Projected Income -->
    <Card class="gap-0 rounded-xl py-0 shadow-none">
        <CardContent class="space-y-0 p-5">

            <!-- Header -->
            <div class="flex flex-wrap items-baseline justify-between gap-2">

                <!-- Title -->
                <h2 class="text-sm leading-tight font-bold">Next 12 Months — Projected</h2>

                <!-- Date Range -->
                <p class="text-xs leading-tight text-foreground-subtle">from current holdings · Aug '26 → Jul '27</p>
            </div>

            <!-- Projection Bars -->
            <div class="mt-4 grid h-20 grid-cols-12 items-end gap-1.5 lg:h-28">

                <!-- Projection -->
                <div
                    v-for="projection in props.projections"
                    :key="projection.month"
                    class="flex h-full min-w-0 flex-col items-center justify-end lg:gap-2"
                >

                    <!-- Value -->
                    <span class="hidden font-mono text-xs leading-tight text-foreground-subtle lg:block">
                        {{ projection.value }}
                    </span>

                    <!-- Bar -->
                    <span
                        class="w-full rounded-sm bg-linear-to-b from-primary to-primary/50"
                        :class="projection.heightClass"
                        aria-hidden="true"
                    />
                </div>
            </div>

            <!-- Month Labels -->
            <div class="mt-2 grid grid-cols-12 gap-1.5">

                <!-- Month -->
                <span
                    v-for="projection in props.projections"
                    :key="`${projection.month}-label`"
                    class="truncate text-center text-xs leading-tight text-foreground-subtle"
                >
                    {{ projection.month }}
                </span>
            </div>
        </CardContent>
    </Card>
</template>
