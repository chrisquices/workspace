<script setup lang="ts">
import { Button } from "lib-strata/ui/primitives/button";
import { Card, CardContent, CardHeader, CardTitle } from "lib-strata/ui/primitives/card";
</script>

<template>

    <!-- Extension -->
    <Card class="w-full max-w-sm">
        <CardHeader class="px-6">
            <CardTitle class="justify-center text-2xl font-semibold tracking-tight">Extension</CardTitle>
        </CardHeader>

        <CardContent>

            <!-- Get Started -->
            <Button type="button" variant="primary" size="default" class="w-full" disabled>
                <span>Get Started</span>
            </Button>
        </CardContent>
    </Card>
</template>

<style></style>
