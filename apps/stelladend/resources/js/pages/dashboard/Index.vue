<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AverageMonthlyIncome from './partials/AverageMonthlyIncome.vue';
import DividendIncomeYtd from './partials/DividendIncomeYtd.vue';
import MonthlyIncomeTarget from './partials/MonthlyIncomeTarget.vue';
import NextPayment from './partials/NextPayment.vue';
import NextTwelveMonthsProjected from './partials/NextTwelveMonthsProjected.vue';
import RecentDividends from './partials/RecentDividends.vue';
import ThisMonth from './partials/ThisMonth.vue';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const nextPaymentTiming = '3 days';

const projectedIncome = [
    { month: 'Aug', value: '$376', heightClass: 'h-20' },
    { month: 'Sep', value: '$224', heightClass: 'h-12' },
    { month: 'Oct', value: '$222', heightClass: 'h-12' },
    { month: 'Nov', value: '$376', heightClass: 'h-20' },
    { month: 'Dec', value: '$224', heightClass: 'h-12' },
    { month: 'Jan', value: '$222', heightClass: 'h-12' },
    { month: 'Feb', value: '$376', heightClass: 'h-20' },
    { month: 'Mar', value: '$224', heightClass: 'h-12' },
    { month: 'Apr', value: '$222', heightClass: 'h-12' },
    { month: 'May', value: '$376', heightClass: 'h-20' },
    { month: 'Jun', value: '$224', heightClass: 'h-12' },
    { month: 'Jul', value: '$222', heightClass: 'h-12' },
];

const recentDividends = [
    {
        ticker: 'JAAA',
        initials: 'JA',
        date: 'JUL 07',
        amount: '+$80.14',
        secondaryAmount: '₲477.634',
        avatarClass: 'bg-accent text-accent-foreground',
    },
    {
        ticker: 'O',
        initials: 'O',
        date: 'JUL 01',
        amount: '+$22.67',
        secondaryAmount: '₲135.113',
        avatarClass: 'bg-info/20 text-info-foreground',
    },
    {
        ticker: 'JEPI',
        initials: 'JE',
        date: 'JUN 30',
        amount: '+$41.02',
        secondaryAmount: '₲244.479',
        avatarClass: 'bg-destructive/20 text-destructive-foreground',
    },
];
// endregion
</script>

<template>

    <!-- Dashboard Page -->
    <div class="flex flex-col gap-4 pb-4">

            <!-- Page Title -->
            <Head title="Dashboard" />

            <!-- Greeting -->
            <header class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 class="text-2xl leading-tight font-bold tracking-tight">Good evening, Christopher</h1>
                    <p class="mt-1 text-sm leading-tight text-foreground-muted">Sunday, July 12 2026</p>
                </div>
            </header>

            <!-- Income Summary -->
            <section
                class="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4"
                aria-label="Income summary"
            >

                <!-- Average Monthly Income -->
                <AverageMonthlyIncome
                    label="Average Monthly Income"
                    value="$273.95"
                    secondary-value="₲1.632.759"
                    note="$3,287.43 /yr · 4.43% yield"
                />

                <!-- Dividend Income YTD -->
                <DividendIncomeYtd
                    label="Dividend Income YTD"
                    value="$1,872.40"
                    secondary-value="₲11.159.504"
                    note="$431.78 to exceed 2025"
                />

                <!-- This Month -->
                <ThisMonth
                    label="This Month — July"
                    value="$187.32"
                    secondary-value="₲1.116.427"
                    note="$102.81 received · $84.51 to come"
                />

                <!-- Next Payment -->
                <NextPayment
                    :label="`Next Payment in ${nextPaymentTiming}`"
                    value="+$84.51"
                    secondary-value="₲503.680"
                    note="JEPI · O · MAIN"
                />
            </section>

            <!-- Monthly Income Target -->
            <MonthlyIncomeTarget
                label="Monthly Income Target"
                current-value="$273.95"
                target-value="$400.00"
                :progress="68"
            />

            <!-- Dashboard Details -->
            <section
                class="grid grid-cols-1 gap-4 lg:grid-cols-2"
                aria-label="Dashboard details"
            >

                <!-- Projected Income -->
                <NextTwelveMonthsProjected :projections="projectedIncome" />

                <!-- Recent Dividends -->
                <RecentDividends :received-dividends="recentDividends" />
            </section>
    </div>
</template>
