<script setup lang="ts">
import { Head } from "@inertiajs/vue3";
import { ReceiptText } from "@lucide/vue";
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
</script>

<template>
    <Head title="Usage" />

    <!-- Usage -->
    <Page>
        <PageSection>
            <PageSectionHeading class="shrink-0 border-b border-border">
                <PageSectionHeadingTitle as="h1" class="font-medium tracking-wide">
                    <ReceiptText class="size-4 shrink-0" aria-hidden="true" />
                    <span>Usage</span>
                </PageSectionHeadingTitle>
            </PageSectionHeading>
            <PageSectionContent />
        </PageSection>
    </Page>
</template>

<style></style>
