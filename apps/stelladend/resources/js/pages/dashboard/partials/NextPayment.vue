<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import {
    StatCard,
    StatCardAction,
    StatCardHeader,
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

    <!-- Next Payment -->
    <StatCard variant="highlight">

        <!-- Payment Timing -->
        <StatCardHeader>

            <!-- Label -->
            <StatCardLabel>{{ props.label }}</StatCardLabel>

            <!-- Action -->
            <StatCardAction>
                <ChevronRight class="size-4 text-primary" aria-hidden="true" />
            </StatCardAction>
        </StatCardHeader>

        <!-- Amount -->
        <StatCardValue>{{ props.value }}</StatCardValue>

        <!-- Secondary Amount -->
        <StatCardSecondaryValue>{{ props.secondaryValue }}</StatCardSecondaryValue>

        <!-- Holdings -->
        <StatCardNote class="truncate">{{ props.note }}</StatCardNote>
    </StatCard>
</template>
