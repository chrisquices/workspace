<script setup lang="ts">
import ErrorPage from "@/components/ErrorPage.vue";

const props = defineProps<{
    status: number
}>();
</script>

<template>
    <ErrorPage :status="props.status" title="Method not allowed" heading="This action isn’t supported here." description="The requested method isn’t allowed for this address." />
</template>

<style></style>
