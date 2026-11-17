<script setup lang="ts">
import { Head } from "@inertiajs/vue3";
import { today } from "@internationalized/date";
import type { DateRange } from "reka-ui";
import { computed, ref, shallowRef } from "vue";
import { sort } from "workspace-packages/utilities/sort";
import type { SortDirection } from "workspace-packages/utilities/sort";
import { Page, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import UsageSidebar from "@/pages/Usages/partials/UsageSidebar.vue";
import UsageReconciliation from "@/pages/Usages/partials/UsageReconciliation.vue";
import UsersUsageFilters from "@/pages/Usages/partials/UsersUsageFilters.vue";
import UsersUsageSummary from "@/pages/Usages/partials/UsersUsageSummary.vue";
import UsersUsageTable from "@/pages/Usages/partials/UsersUsageTable.vue";
import type { UsageUserOption, UserUsage, UserUsageSortColumn } from "@/types/usage";

const currentDate = today("UTC");
const dateRange = shallowRef<DateRange>({
    start: currentDate.subtract({
        days: 29,
    }),
    end: currentDate,
});
const userId = ref<number | "all">("all");
const users: UsageUserOption[] = [
    {
        id: 1,
        name: "Demo User",
    },
    {
        id: 2,
        name: "Example User",
    },
];
const sortBy = ref<UserUsageSortColumn>("date");
const sortDirection = ref<SortDirection>("desc");
const usages: UserUsage[] = [
    {
        date: "2026-11-17",
        dateFormatted: "Nov 17, 2026",
        userId: 1,
        userName: "Demo User",
        creditSpend: "1.250000000000",
        creditSpendFormatted: "$1.2500",
        providerCost: "1.000000000000",
        providerCostFormatted: "$1.0000",
        profit: "0.250000000000",
        profitFormatted: "$0.2500",
    },
    {
        date: "2026-11-16",
        dateFormatted: "Nov 16, 2026",
        userId: 2,
        userName: "Example User",
        creditSpend: "0.625000000000",
        creditSpendFormatted: "$0.6250",
        providerCost: "0.500000000000",
        providerCostFormatted: "$0.5000",
        profit: "0.125000000000",
        profitFormatted: "$0.1250",
    },
];
const dateFilteredUsages = computed(function () {
    const start = dateRange.value.start?.toString();
    const end = dateRange.value.end?.toString();

    return usages.filter(function (usage) {
        return !start || !end || (usage.date >= start && usage.date <= end);
    });
});
const sortedUsages = computed(function () {
    const filteredUsages = dateFilteredUsages.value.filter(function (usage) {
        return userId.value === "all" || usage.userId === userId.value;
    });

    return sort(filteredUsages, {
        by: function (usage) {
            const value = usage[sortBy.value];

            return sortBy.value === "date" || sortBy.value === "userName" ? value : Number(value);
        },

        direction: sortDirection.value,
    });
});
const demoCurrencyFormatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
});
const summary = computed(function () {
    const totals = sortedUsages.value.reduce(
        function (total, usage) {
            return {
                creditSpend: total.creditSpend + Number(usage.creditSpend),
                providerCost: total.providerCost + Number(usage.providerCost),
                profit: total.profit + Number(usage.profit),
            };
        },
        {
            creditSpend: 0,
            providerCost: 0,
            profit: 0,
        },
    );

    return {
        creditSpend: demoCurrencyFormatter.format(totals.creditSpend),
        providerCost: demoCurrencyFormatter.format(totals.providerCost),
        profit: demoCurrencyFormatter.format(totals.profit),
    };
});
const demoProviderUsage = [
    {
        date: "2026-11-17",
        cost: 1,
    },
    {
        date: "2026-11-16",
        cost: 0.5,
    },
];
const reconciliation = computed(function () {
    const start = dateRange.value.start?.toString();
    const end = dateRange.value.end?.toString();
    const localProviderCost = dateFilteredUsages.value.reduce(
        function (total, usage) {
            return total + Number(usage.providerCost);
        },
        0,
    );
    const providerReportedCost = demoProviderUsage
        .filter(function (usage) {
            return !start || !end || (usage.date >= start && usage.date <= end);
        })
        .reduce(
            function (total, usage) {
                return total + usage.cost;
            },
            0,
        );

    return {
        localProviderCost: demoCurrencyFormatter.format(localProviderCost),
        providerReportedCost: demoCurrencyFormatter.format(providerReportedCost),
        difference: demoCurrencyFormatter.format(localProviderCost - providerReportedCost),
    };
});

function sortUsages(column: UserUsageSortColumn): void {
    sortDirection.value = sortBy.value === column && sortDirection.value === "asc" ? "desc" : "asc";
    sortBy.value = column;
}
</script>

<template>
    <Page class="flex-col lg:flex-row">
        <Head title="Usage" />

        <UsageSidebar />

        <!-- Usage -->
        <PageMain>
            <PageSection>
                <PageSectionHeading class="shrink-0 border-b border-border">
                    <PageSectionHeadingTitle as="h1" class="font-medium tracking-wide" />
                </PageSectionHeading>

                <UsersUsageFilters v-model:date-range="dateRange" v-model:user-id="userId" :users="users" />
                <PageSectionContent>
                    <UsersUsageSummary :credit-spend="summary.creditSpend" :provider-cost="summary.providerCost" :profit="summary.profit" />
                    <UsersUsageTable :usages="sortedUsages" :sort-by="sortBy" :sort-direction="sortDirection" @sort="sortUsages" />
                    <UsageReconciliation
                        :local-provider-cost="reconciliation.localProviderCost"
                        :provider-reported-cost="reconciliation.providerReportedCost"
                        :difference="reconciliation.difference"
                        description="Demo comparison for all users within the selected dates. Pixelforge usage is not connected yet." />
                </PageSectionContent>
            </PageSection>
        </PageMain>
    </Page>
</template>

<style></style>
