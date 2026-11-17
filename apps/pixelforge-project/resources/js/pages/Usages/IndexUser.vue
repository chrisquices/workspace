<script setup lang="ts">
import { Head } from "@inertiajs/vue3";
import { computed, ref } from "vue";
import { sort } from "workspace-packages/utilities/sort";
import { Button } from "workspace-packages/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { ToggleGroup, ToggleGroupItem } from "workspace-packages/ui/toggle-group";
import { Page, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import UsageSidebar from "@/pages/Usages/partials/UsageSidebar.vue";

const transactionFilter = ref("all");
const sortBy = ref<"transaction" | "date" | "amount">("date");
const sortDirection = ref<"asc" | "desc">("desc");
const transactions = [
    {
        id: 1,
        type: "purchases",
        transaction: "Credit purchase",
        date: "2026-11-17T15:08:00",
        dateLabel: "Nov 17, 2026 at 3:08 PM",
        amount: 1000,
        amountLabel: "+$10.00",
    },
    {
        id: 2,
        type: "generations",
        transaction: "Image generation",
        date: "2026-11-17T15:05:00",
        dateLabel: "Nov 17, 2026 at 3:05 PM",
        amount: -8,
        amountLabel: "−$0.08",
    },
];
const visibleTransactions = computed(function () {
    const filteredTransactions = transactions.filter(function (transaction) {
        return !transactionFilter.value || transactionFilter.value === "all" || transaction.type === transactionFilter.value;
    });

    return sort(filteredTransactions, {
        by: function (transaction) {
            return transaction[sortBy.value];
        },

        direction: sortDirection.value,
    });
});

function sortTransactions(column: typeof sortBy.value): void {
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
                    <PageSectionHeadingTitle as="h1" class="font-medium tracking-wide">
                        Usage
                    </PageSectionHeadingTitle>
                </PageSectionHeading>

                <!-- Transaction filters -->
                <div class="flex min-h-header-height-sm shrink-0 items-center bg-surface-muted px-2 py-1 solid-surface noise-texture">
                    <ToggleGroup type="single" variant="ghost" size="sm" :spacing="1" class="flex-wrap" v-model="transactionFilter" aria-label="Transaction filters">

                        <!-- All Transactions -->
                        <ToggleGroupItem class="rounded-full" value="all">
                            All Transactions
                        </ToggleGroupItem>

                        <!-- Credit Purchases -->
                        <ToggleGroupItem class="rounded-full" value="purchases">
                            Credit Purchases
                        </ToggleGroupItem>

                        <!-- Image Generation -->
                        <ToggleGroupItem class="rounded-full" value="generations">
                            Image Generation
                        </ToggleGroupItem>
                    </ToggleGroup>
                </div>

                <PageSectionContent>

                    <!-- Transaction history -->
                    <Table>
                        <TableHeader>
                            <TableRow>

                                <!-- Transaction -->
                                <TableHead sortable :sorted="sortBy === 'transaction'" :sort-direction="sortDirection" @click="sortTransactions('transaction')">

                                    <!-- Transaction -->
                                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                        <span>Transaction</span>
                                    </Button>
                                </TableHead>

                                <!-- Date -->
                                <TableHead sortable :sorted="sortBy === 'date'" :sort-direction="sortDirection" @click="sortTransactions('date')">

                                    <!-- Date -->
                                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                        <span>Date</span>
                                    </Button>
                                </TableHead>

                                <!-- Amount -->
                                <TableHead class="text-right" sortable :sorted="sortBy === 'amount'" :sort-direction="sortDirection" @click="sortTransactions('amount')">

                                    <!-- Amount -->
                                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                        <span>Amount</span>
                                    </Button>
                                </TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>

                            <!-- Transaction -->
                            <TableRow v-for="transaction in visibleTransactions" :key="transaction.id">

                                <!-- Transaction -->
                                <TableCell>
                                    {{ transaction.transaction }}
                                </TableCell>

                                <!-- Date -->
                                <TableCell>
                                    {{ transaction.dateLabel }}
                                </TableCell>

                                <!-- Amount -->
                                <TableCell class="text-right tabular-nums">
                                    {{ transaction.amountLabel }}
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </PageSectionContent>
            </PageSection>
        </PageMain>
    </Page>
</template>

<style></style>
