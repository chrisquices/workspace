<script setup lang="ts">
import { Head, Link } from "@inertiajs/vue3";
import { History, Settings } from "@lucide/vue";
import { computed, ref } from "vue";
import { sort } from "workspace-packages/utilities/sort";
import { Button } from "workspace-packages/ui/button";
import { Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { ToggleGroup, ToggleGroupItem } from "workspace-packages/ui/toggle-group";
import { index as usage } from "@/actions/App/Http/Controllers/Settings/UsageController";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";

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
        <Head title="Settings — Usage History" />

        <!-- Settings navigation -->
        <PageAside class="border-b border-border lg:border-r lg:border-b-0">
            <Sidebar size="default" side="left" class="min-h-0 w-full lg:w-sidebar-width" collapsible="none">
                <SidebarHeader class="border-b border-border">
                    <h2 class="flex items-center gap-2 font-medium">
                        <Settings aria-hidden="true" />
                        <span>Settings</span>
                    </h2>
                </SidebarHeader>
                <SidebarContent class="">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton as-child is-active>
                                <Link :href="usage()" aria-current="page">
                                    <History aria-hidden="true" />
                                    <span>Usage History</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarContent>
            </Sidebar>
        </PageAside>

        <!-- Usage history -->
        <PageMain>
            <PageSection>
                <PageSectionHeading class="shrink-0 border-b border-border">
                    <PageSectionHeadingTitle as="h1" class="font-medium tracking-wide">
                        Usage History
                    </PageSectionHeadingTitle>
                </PageSectionHeading>
                <!-- Transaction filters -->
                <div class="flex min-h-header-height-sm shrink-0 items-center bg-surface-muted px-2 py-1 solid-surface noise-texture">
                    <ToggleGroup v-model="transactionFilter" type="single" variant="ghost" size="sm" :spacing="1" class="flex-wrap" aria-label="Transaction filters">
                        <ToggleGroupItem value="all" class="rounded-full">
                            All Transactions
                        </ToggleGroupItem>
                        <ToggleGroupItem value="purchases" class="rounded-full">
                            Credit Purchases
                        </ToggleGroupItem>
                        <ToggleGroupItem value="generations" class="rounded-full">
                            Image Generation
                        </ToggleGroupItem>
                    </ToggleGroup>
                </div>

                <PageSectionContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <!-- Transaction -->
                                <TableHead sortable :sorted="sortBy === 'transaction'" :sort-direction="sortDirection" @click="sortTransactions('transaction')">
                                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                        Transaction
                                    </Button>
                                </TableHead>

                                <!-- Date -->
                                <TableHead sortable :sorted="sortBy === 'date'" :sort-direction="sortDirection" @click="sortTransactions('date')">
                                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                        Date
                                    </Button>
                                </TableHead>

                                <!-- Amount -->
                                <TableHead sortable :sorted="sortBy === 'amount'" :sort-direction="sortDirection" class="text-right" @click="sortTransactions('amount')">
                                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                        Amount
                                    </Button>
                                </TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            <TableRow v-for="transaction in visibleTransactions" :key="transaction.id">
                                <TableCell>
                                    {{ transaction.transaction }}
                                </TableCell>
                                <TableCell>
                                    {{ transaction.dateLabel }}
                                </TableCell>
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
