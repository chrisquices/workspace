<script setup lang="ts">
import { Head, Link } from "@inertiajs/vue3";
import { History, Settings } from "@lucide/vue";
import { ref } from "vue";
import { Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { ToggleGroup, ToggleGroupItem } from "workspace-packages/ui/toggle-group";
import { index as usage } from "@/actions/App/Http/Controllers/Settings/UsageController";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";

const transactionFilter = ref("all");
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
                <SidebarContent class="p-4">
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
                                    <TableHead sortable>
                                        Transaction
                                    </TableHead>
            
                                    <!-- Date -->
                                    <TableHead sortable>
                                        Date
                                    </TableHead>
            
                                    <!-- Amount -->
                                    <TableHead sortable class="text-right">
                                        Amount
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
            
                            <TableBody>
            
                                <!-- Placeholder purchase -->
                                <TableRow v-if="transactionFilter !== 'generations'">
            
                                    <!-- Transaction -->
                                    <TableCell>
                                        Credit purchase
                                    </TableCell>
            
                                    <!-- Date -->
                                    <TableCell>
                                        Nov 17, 2026 at 3:08 PM
                                    </TableCell>
            
                                    <!-- Amount -->
                                    <TableCell class="text-right tabular-nums">
                                        +$10.00
                                    </TableCell>
                                </TableRow>
            
                                <!-- Placeholder spending -->
                                <TableRow v-if="transactionFilter !== 'purchases'">
            
                                    <!-- Transaction -->
                                    <TableCell>
                                        Image generation
                                    </TableCell>
            
                                    <!-- Date -->
                                    <TableCell>
                                        Nov 17, 2026 at 3:05 PM
                                    </TableCell>
            
                                    <!-- Amount -->
                                    <TableCell class="text-right tabular-nums">
                                        −$0.08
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
