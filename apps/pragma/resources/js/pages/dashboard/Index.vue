<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from 'workspace-packages/ui/card';
</script>

<template>

    <!-- Dashboard -->
    <Card class="relative isolate h-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-border bg-surface noise-texture-none pt-0 shadow-popover!">
        <CardHeader>

            <!-- Dashboard title -->
            <CardTitle>Dashboard</CardTitle>
        </CardHeader>

        <CardContent>
            <p class="text-sm text-foreground-muted">
                Your active sessions will appear here.
            </p>
        </CardContent>
    </Card>
</template>
