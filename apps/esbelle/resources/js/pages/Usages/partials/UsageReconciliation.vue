<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "workspace-packages/ui/card";

const props = defineProps<{
    localProviderCost: string
    providerReportedCost: string
    difference: string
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
                <dl class="grid grid-cols-1 gap-6 sm:grid-cols-3">

                    <!-- Local provider cost -->
                    <div class="flex flex-col gap-2">
                        <dt class="text-sm text-foreground-muted">Local Provider Cost</dt>
                        <dd class="text-2xl font-semibold tabular-nums">{{ props.localProviderCost }}</dd>
                    </div>

                    <!-- Pixelforge reported cost -->
                    <div class="flex flex-col gap-2">
                        <dt class="text-sm text-foreground-muted">Pixelforge Reported Cost</dt>
                        <dd class="text-2xl font-semibold tabular-nums">{{ props.providerReportedCost }}</dd>
                    </div>

                    <!-- Difference -->
                    <div class="flex flex-col gap-2">
                        <dt class="text-sm text-foreground-muted">Difference (Local − Pixelforge)</dt>
                        <dd class="text-2xl font-semibold tabular-nums">{{ props.difference }}</dd>
                    </div>
                </dl>
            </CardContent>
        </Card>
    </div>
</template>

<style></style>
