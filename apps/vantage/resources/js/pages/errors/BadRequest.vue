<script setup lang="ts">
import ErrorPage from '@/components/ErrorPage.vue';
const props = defineProps<{ status: number }>();
</script>

<template>
    <ErrorPage
        :status="props.status"
        title="Bad request"
        heading="We couldn’t process that request."
        description="Please check your request and try again." />
</template>
