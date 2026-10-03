<script setup lang="ts">
import { computed } from 'vue';
import { Badge } from 'escore-packages/ui/badge';
import { Card } from 'escore-packages/ui/card';
import { Progress } from 'escore-packages/ui/progress';
import { Separator } from 'escore-packages/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from 'escore-packages/ui/sheet';
import { Table, TableBody, TableCell, TableRow } from 'escore-packages/ui/table';
import { SecurityAvatar } from '@/components/app/SecurityAvatar';
import type { SecuritySheetSecurity } from '@/composables/useSecuritySheet';

const props = defineProps<{
    security?: SecuritySheetSecurity | null;
}>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const open = defineModel<boolean>('open', { default: false });

const guaraniRate = 5960;
const paymentDates = {
    Monthly: ['AUG 07', 'SEP 05', 'OCT 07', 'NOV 06', 'DEC 07'],
    Quarterly: ['SEP 25', 'DEC 24', "MAR 26 '27", "JUN 25 '27"],
} as const;
const growthRates: Record<string, number> = {
    ABBV: 0.078,
    JAAA: 0,
    JEPI: 0,
    KO: 0.05,
    MAIN: 0.021,
    MSFT: 0.102,
    O: 0.031,
    PG: 0.052,
    SCHD: 0.082,
    XYLD: 0,
};

const formatUsd = (value: number) =>
    value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
    });

const formatGuarani = (value: number) => `₲${Math.round(value * guaraniRate).toLocaleString('de-DE')}`;

const paymentsPerYear = computed(() => (props.security?.frequency === 'Monthly' ? 12 : 4));
const exDividendChip = computed(() =>
    props.security
        ? `Ex-dividend ${props.security.exDividendDate} · ${props.security.exDividendTiming}`
        : 'Ex-dividend —',
);
const paymentChip = computed(() =>
    props.security
        ? `Pays ${props.security.paymentDate} · ${props.security.paymentTiming}`
        : 'Payment —',
);
const payments = computed(() => {
    if (!props.security) {
        return [];
    }

    const amount = props.security.dividendPerShare / paymentsPerYear.value;
    const dates = [
        props.security.paymentDate,
        ...paymentDates[props.security.frequency],
    ].filter((date, index, allDates) => allDates.indexOf(date) === index);

    return dates.slice(0, 5).map((date) => ({
        date,
        amount: formatUsd(amount),
        secondaryAmount: formatGuarani(amount),
    }));
});
const growthRate = computed(() => {
    if (!props.security) {
        return 0;
    }

    return growthRates[props.security.ticker] ?? (props.security.frequency === 'Quarterly' ? 0.04 : 0.02);
});
const dividendHistory = computed(() => {
    if (!props.security) {
        return [];
    }

    return [2022, 2023, 2024, 2025, 2026].map((year) => {
        const dividend = props.security!.dividendPerShare / Math.pow(1 + growthRate.value, 2026 - year);
        const progress = props.security!.dividendPerShare
            ? Math.round((dividend / props.security!.dividendPerShare) * 100)
            : 0;

        return {
            year,
            dividend: formatUsd(dividend),
            progress,
        };
    });
});
const growthNote = computed(() => {
    if (!props.security) {
        return '';
    }

    if (!growthRate.value) {
        return 'Income fund — payout varies';
    }

    return `Raised every year — about ${(growthRate.value * 100).toFixed(1)}% per year`;
});
// endregion
</script>

<template>

    <!-- Security Sheet -->
    <Sheet v-model:open="open">
        <SheetContent class="w-full overflow-hidden sm:max-w-md">

            <!-- Security Identity -->
            <SheetHeader class="pr-12">
                <div v-if="security" class="flex items-center gap-3">
                    <SecurityAvatar :src="security.src" :name="security.name" class="size-10 shrink-0" />
                    <div class="min-w-0">
                        <SheetTitle class="text-lg tracking-wide">{{ security.ticker }}</SheetTitle>
                        <SheetDescription class="truncate">
                            {{ security.name }} · {{ security.frequency }} payer
                        </SheetDescription>
                    </div>
                </div>
                <SheetTitle v-else>Security details</SheetTitle>
            </SheetHeader>

            <div v-if="security" class="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">

                <!-- Upcoming Dates -->
                <div class="flex flex-wrap gap-2">

                    <!-- Ex-Dividend Date -->
                    <Badge variant="secondary" size="lg">{{ exDividendChip }}</Badge>

                    <!-- Payment Date -->
                    <Badge variant="primary" size="lg">{{ paymentChip }}</Badge>
                </div>

                <!-- Security Metrics -->
                <div class="mt-5 grid grid-cols-2 gap-3">

                    <!-- Price -->
                    <Card class="gap-0 rounded-lg p-4 shadow-none">
                        <p class="text-xs font-semibold tracking-widest text-foreground-subtle">PRICE</p>
                        <p class="mt-2 font-mono text-base font-semibold">{{ formatUsd(security.price) }}</p>
                        <p class="mt-1 font-mono text-xs text-foreground-subtle">{{ formatGuarani(security.price) }}</p>
                    </Card>

                    <!-- Dividend Yield -->
                    <Card class="gap-0 rounded-lg p-4 shadow-none">
                        <p class="text-xs font-semibold tracking-widest text-foreground-subtle">DIVIDEND YIELD</p>
                        <p class="mt-2 font-mono text-base font-semibold text-primary">{{ security.yieldPercent.toFixed(2) }}%</p>
                        <p class="mt-1 text-xs text-foreground-subtle">Annual distribution yield</p>
                    </Card>

                    <!-- Dividend per Share -->
                    <Card class="gap-0 rounded-lg p-4 shadow-none">
                        <p class="text-xs font-semibold tracking-widest text-foreground-subtle">DIVIDEND / SHARE</p>
                        <p class="mt-2 font-mono text-base font-semibold">{{ formatUsd(security.dividendPerShare) }}</p>
                        <p class="mt-1 font-mono text-xs text-foreground-subtle">{{ formatGuarani(security.dividendPerShare) }}</p>
                    </Card>

                    <!-- Payment Frequency -->
                    <Card class="gap-0 rounded-lg p-4 shadow-none">
                        <p class="text-xs font-semibold tracking-widest text-foreground-subtle">FREQUENCY</p>
                        <p class="mt-2 text-base font-semibold">{{ security.frequency }}</p>
                        <p class="mt-1 text-xs text-foreground-subtle">{{ paymentsPerYear }} payments per year</p>
                    </Card>
                </div>

                <!-- Separator -->
                <Separator class="my-6" />

                <!-- Payments -->
                <section>
                    <h3 class="mb-2 text-xs font-semibold tracking-widest text-foreground-subtle">PAYMENTS PER SHARE</h3>
                    <Table>
                        <TableBody>
                            <TableRow v-for="payment in payments" :key="payment.date" class="hover:bg-transparent">

                                <!-- Payment Date -->
                                <TableCell class="px-0 font-mono text-xs text-foreground-muted">
                                    {{ payment.date }}
                                </TableCell>

                                <!-- Secondary Amount -->
                                <TableCell class="px-0 text-right font-mono text-xs text-foreground-subtle">
                                    {{ payment.secondaryAmount }}
                                </TableCell>

                                <!-- Payment Amount -->
                                <TableCell class="px-0 text-right font-mono text-sm font-semibold text-primary">
                                    {{ payment.amount }}
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </section>

                <!-- Separator -->
                <Separator class="my-6" />

                <!-- Dividend History -->
                <section>
                    <h3 class="mb-4 text-xs font-semibold tracking-widest text-foreground-subtle">
                        DIVIDEND PER SHARE BY YEAR
                    </h3>
                    <div class="flex flex-col gap-3">
                        <div v-for="year in dividendHistory" :key="year.year" class="grid grid-cols-5 items-center gap-3">
                            <span class="font-mono text-xs text-foreground-subtle">{{ year.year }}</span>
                            <Progress
                                :model-value="year.progress"
                                class="col-span-3 h-1.5"
                                :aria-label="`${year.year} dividend per share ${year.dividend}`"
                            />
                            <span class="text-right font-mono text-xs text-foreground-muted">{{ year.dividend }}</span>
                        </div>
                    </div>
                    <p class="mt-4 text-sm text-foreground-muted">{{ growthNote }}</p>
                </section>
            </div>

            <div v-else class="flex flex-1 items-center justify-center px-6 text-sm text-foreground-muted">
                Select a security to view its details.
            </div>
        </SheetContent>
    </Sheet>
</template>
