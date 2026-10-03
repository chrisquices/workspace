<script setup lang="ts">
import {
    StatCard,
    StatCardLabel,
    StatCardNote,
    StatCardSecondaryValue,
    StatCardValue,
} from '@/components/app/StatCard';

const props = defineProps<{
    label: string;
    value: string;
    secondaryValue: string;
    note: string;
}>();
</script>

<template>

    <!-- Average Monthly Income -->
    <StatCard>

        <!-- Label -->
        <StatCardLabel>{{ props.label }}</StatCardLabel>

        <!-- Value -->
        <StatCardValue>{{ props.value }}</StatCardValue>

        <!-- Secondary Value -->
        <StatCardSecondaryValue>{{ props.secondaryValue }}</StatCardSecondaryValue>

        <!-- Note -->
        <StatCardNote>{{ props.note }}</StatCardNote>
    </StatCard>
</template>
