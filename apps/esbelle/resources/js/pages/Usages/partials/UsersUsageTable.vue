<script setup lang="ts">
import { Button } from "workspace-packages/ui/button";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import type { SortDirection } from "workspace-packages/utilities/sort";
import type { UserUsage, UserUsageSortColumn } from "@/types/usage";

const props = defineProps<{
    usages: UserUsage[]
    sortBy: UserUsageSortColumn
    sortDirection: SortDirection
}>();

const emit = defineEmits<{
    sort: [column: UserUsageSortColumn]
}>();
</script>
<template>
    <Table>
        <TableHeader>
            <TableRow>
                <!-- Date -->
                <TableHead sortable :sorted="props.sortBy === 'date'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'date')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Date</span>
                    </Button>
                </TableHead>
                <!-- User -->
                <TableHead sortable :sorted="props.sortBy === 'userName'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'userName')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>User</span>
                    </Button>
                </TableHead>
                <!-- Credit Spend -->
                <TableHead class="text-right" sortable :sorted="props.sortBy === 'creditSpend'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'creditSpend')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Credit Spend</span>
                    </Button>
                </TableHead>
                <!-- Provider Cost -->
                <TableHead class="text-right" sortable :sorted="props.sortBy === 'providerCost'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'providerCost')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Provider Cost</span>
                    </Button>
                </TableHead>
                <!-- Profit -->
                <TableHead class="text-right" sortable :sorted="props.sortBy === 'profit'" :sort-direction="props.sortDirection" @click.exact="emit('sort', 'profit')">
                    <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                        <span>Profit</span>
                    </Button>
                </TableHead>
            </TableRow>
        </TableHeader>

        <TableBody>
            <TableEmpty v-if="!props.usages.length" :colspan="5">No usage found.</TableEmpty>
            <TableRow v-for="usage in props.usages" :key="`${usage.date}-${usage.userId}`">

                <!-- Date -->
                <TableCell>
                    {{ usage.dateLabel }}
                </TableCell>
                <!-- User -->
                <TableCell>
                    {{ usage.userName }}
                </TableCell>
                <!-- Credit Spend -->
                <TableCell class="text-right tabular-nums">
                    {{ usage.creditSpendLabel }}
                </TableCell>
                <!-- Provider Cost -->
                <TableCell class="text-right tabular-nums">
                    {{ usage.providerCostLabel }}
                </TableCell>
                <!-- Profit -->
                <TableCell class="text-right tabular-nums">
                    {{ usage.profitLabel }}
                </TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>

<style></style>
