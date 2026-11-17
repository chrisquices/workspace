<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "workspace-packages/ui/card";
import type { UsageReconciliationTotals } from "@/types/usage";

const props = defineProps<{
    reconciliation: UsageReconciliationTotals | null
    description: string
}>();
</script>

<template>
    <div class="p-4">

        <!-- Provider Cost Reconciliation -->
        <Card class="bg-surface-muted shadow-none!">
            <CardHeader>
                <CardTitle>Provider Cost Reconciliation</CardTitle>
                <CardDescription>{{ props.description }}</CardDescription>
            </CardHeader>

            <CardContent>
                <dl v-if="props.reconciliation" class="grid grid-cols-1 gap-6 sm:grid-cols-3">

                    <!-- Local provider cost -->
                    <div class="flex flex-col gap-2">
                        <dt class="text-sm text-foreground-muted">Local Provider Cost</dt>
                        <dd class="text-2xl font-semibold tabular-nums">{{ props.reconciliation.localProviderCostFormatted }}</dd>
                    </div>

                    <!-- Pixelforge reported cost -->
                    <div class="flex flex-col gap-2">
                        <dt class="text-sm text-foreground-muted">Pixelforge Reported Cost</dt>
                        <dd class="text-2xl font-semibold tabular-nums">{{ props.reconciliation.providerReportedCostFormatted }}</dd>
                    </div>

                    <!-- Difference -->
                    <div class="flex flex-col gap-2">
                        <dt class="text-sm text-foreground-muted">Difference (Local − Pixelforge)</dt>
                        <dd class="text-2xl font-semibold tabular-nums">{{ props.reconciliation.differenceFormatted }}</dd>
                    </div>
                </dl>
                <p v-else role="status">Unavailable. Could not load the Pixelforge cost comparison.</p>
            </CardContent>
        </Card>
    </div>
</template>

<style></style>
