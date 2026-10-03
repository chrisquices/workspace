<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import { Button } from 'escore-packages/ui/button';
import { Card, CardContent } from 'escore-packages/ui/card';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
interface Dividend {
    ticker: string;
    initials: string;
    date: string;
    amount: string;
    secondaryAmount: string;
    avatarClass: string;
}

const props = defineProps<{
    receivedDividends: Dividend[];
}>();
// endregion
</script>

<template>

    <!-- Recent Dividends -->
    <Card class="gap-0 rounded-xl py-0 shadow-none">
        <CardContent class="space-y-0 p-5">

            <!-- Header -->
            <div class="flex items-baseline justify-between gap-2">

                <!-- Title -->
                <h2 class="text-sm leading-tight font-bold">Recent Dividends</h2>

                <!-- View all -->
                <Button type="button"
                    as="span"
                    variant="link"
                    size="sm"
                    class="h-auto cursor-default p-0 leading-tight text-primary hover:no-underline"
                >
                    View all
                    <ChevronRight
                        class="size-3"
                        aria-hidden="true"
                    />
                </Button>
            </div>

            <!-- Dividend List -->
            <div class="mt-2 divide-y divide-border-faint">

                <!-- Dividend -->
                <div
                    v-for="dividend in props.receivedDividends"
                    :key="`${dividend.ticker}-${dividend.date}`"
                    class="flex items-center justify-between gap-3 py-2.5"
                >

                    <!-- Identity -->
                    <div class="flex min-w-0 items-center gap-3">

                        <!-- Initials -->
                        <span
                            class="flex size-8 shrink-0 items-center justify-center rounded-md text-xs leading-tight font-bold"
                            :class="dividend.avatarClass"
                            aria-hidden="true"
                        >
                            {{ dividend.initials }}
                        </span>

                        <!-- Security Details -->
                        <span class="min-w-0">

                            <!-- Ticker -->
                            <span class="block text-sm leading-tight font-semibold">
                                {{ dividend.ticker }}
                            </span>

                            <!-- Date -->
                            <span class="block text-xs leading-tight text-foreground-subtle">
                                {{ dividend.date }}
                            </span>
                        </span>
                    </div>

                    <!-- Payment Amounts -->
                    <span class="shrink-0 text-right">

                        <!-- Amount -->
                        <span class="block font-mono text-sm leading-tight text-primary">
                            {{ dividend.amount }}
                        </span>

                        <!-- Secondary Amount -->
                        <span class="block font-mono text-xs leading-tight text-foreground-subtle">
                            {{ dividend.secondaryAmount }}
                        </span>
                    </span>
                </div>
            </div>
        </CardContent>
    </Card>
</template>
