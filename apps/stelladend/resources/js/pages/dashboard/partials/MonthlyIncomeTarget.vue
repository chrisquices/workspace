<script setup lang="ts">
import { Star } from '@lucide/vue';
import { computed, ref } from 'vue';
import { Button } from 'escore-packages/ui/button';
import { Card, CardContent } from 'escore-packages/ui/card';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from 'escore-packages/ui/dialog';
import { Field, FieldLabel } from 'escore-packages/ui/field';
import { Input } from 'escore-packages/ui/input';
import { Progress } from 'escore-packages/ui/progress';

const props = defineProps<{
    label: string;
    currentValue: string;
    targetValue: string;
    progress: number;
}>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
function parseAmount(value: string): number | null {
    const amount = Number(value.replace(/[^0-9.-]/g, ''));

    return Number.isFinite(amount) ? amount : null;
}

function formatAmount(value: number): string {
    return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
    });
}

const initialTargetAmount = parseAmount(props.targetValue);
const targetAmount = ref(initialTargetAmount);
const goalDraft = ref(initialTargetAmount?.toString() ?? '');
const isGoalDialogOpen = ref(false);

const displayedTargetValue = computed(() =>
    targetAmount.value === null ? props.targetValue : formatAmount(targetAmount.value),
);
const displayedProgress = computed(() => {
    const currentAmount = parseAmount(props.currentValue);

    if (currentAmount === null || targetAmount.value === null || targetAmount.value <= 0) {
        return props.progress;
    }

    return Math.round((currentAmount / targetAmount.value) * 100);
});
const progressPosition = computed(
    () => `${Math.min(100, Math.max(0, displayedProgress.value))}%`,
);
const isGoalDraftValid = computed(() => {
    const amount = Number(goalDraft.value);

    return Number.isFinite(amount) && amount > 0;
});

function openGoalDialog(): void {
    goalDraft.value = targetAmount.value?.toString() ?? '';
    isGoalDialogOpen.value = true;
}

function saveGoal(): void {
    if (!isGoalDraftValid.value) {
        return;
    }

    targetAmount.value = Number(goalDraft.value);
    isGoalDialogOpen.value = false;
}
// endregion
</script>

<template>

    <!-- Monthly Income Target -->
    <Card class="gap-0 rounded-xl py-0 shadow-none">
        <CardContent class="space-y-0 p-5">

            <!-- Target Summary -->
            <div class="flex flex-wrap items-baseline justify-between gap-3">

                <!-- Label -->
                <p class="text-xs leading-tight font-medium text-foreground-muted">{{ label }}</p>

                <!-- Target Values -->
                <div class="flex items-baseline gap-3">
                    <p class="font-mono text-sm leading-tight font-semibold text-foreground-muted">
                        <span class="text-primary">{{ currentValue }}</span>
                        of
                        <span class="text-primary">{{ displayedTargetValue }}</span>
                    </p>

                    <!-- Edit -->
                    <Button
                        type="button"
                        variant="link"
                        size="sm"
                        class="h-auto p-0 leading-tight"
                        @click="openGoalDialog"
                    >
                        Edit
                    </Button>
                </div>
            </div>

            <!-- Accessible Progress -->
            <Progress
                :model-value="displayedProgress"
                class="sr-only"
                :aria-label="`${displayedProgress} percent of ${label.toLowerCase()}`"
            />

            <!-- Progress Visualization -->
            <div class="relative mt-2 mr-4 h-6" aria-hidden="true">

                <!-- Progress Track -->
                <div class="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full bg-background">

                    <!-- Progress Fill -->
                    <div class="h-full rounded-full bg-linear-to-r from-orange to-yellow" :style="{ width: progressPosition }" />
                </div>

                <!-- Current Progress -->
                <div class="absolute top-1/2 z-10 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-yellow bg-yellow font-mono text-xs font-bold! text-primary-foreground tabular-nums shadow-sm" :style="{ left: progressPosition }">
                    {{ displayedProgress }}
                </div>

                <!-- Target Marker -->
                <div class="absolute top-1/2 right-0 z-10 flex size-8 translate-x-1/2 -translate-y-1/2">

                    <!-- Target Marker -->
                    <Button type="button" as="span" variant="outline" size="icon-sm" class="rounded-full border-primary/50 text-primary">
                        <Star aria-hidden="true" />
                    </Button>
                </div>
            </div>
        </CardContent>
    </Card>

    <!-- Monthly Income Goal Dialog -->
    <Dialog v-model:open="isGoalDialogOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Monthly income goal</DialogTitle>
                <DialogDescription>Dollars of dividend income per month you're aiming for.</DialogDescription>
            </DialogHeader>

            <form class="space-y-6" @submit.prevent="saveGoal">

                <!-- Monthly income goal -->
                <Field :data-invalid="false">
                    <FieldLabel for="monthly-income-goal" class="sr-only">
                        Monthly income goal
                    </FieldLabel>
                    <FieldContent>
                    <Input
                        id="monthly-income-goal"
                        v-model="goalDraft"
                        type="number"
                        min="1"
                        step="0.01"
                        placeholder="e.g. 400"
                        class="font-mono"
                        inputmode="decimal"
                        :aria-invalid="false"
                    />
                    </FieldContent>
                </Field>

                <DialogFooter>

                    <!-- Cancel -->
                    <DialogClose as-child>

                        <!-- Cancel -->
                        <Button type="button" variant="outline" size="default">Cancel</Button>
                    </DialogClose>

                    <!-- Save goal -->
                    <Button type="submit" :disabled="!isGoalDraftValid" size="default" variant="primary">
                        Save goal
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>
</template>
