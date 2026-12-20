<script setup lang="ts">
import { Checkbox } from "@/components/primitives/checkbox";
import { Field, FieldContent, FieldLabel } from "@/components/primitives/field";

const props = defineProps<{
    id: string
    label: string
    modelValue: boolean
}>();

const emit = defineEmits<{ "update:modelValue": [checked: boolean] }>();
</script>

<template>

    <!-- Checkbox option -->
    <Field orientation="horizontal" :data-invalid="false">

        <!-- Select option -->
        <Checkbox :id="props.id" :model-value="props.modelValue" @update:model-value="emit('update:modelValue', $event === true)" />

        <FieldContent>
            <FieldLabel :for="props.id">{{ props.label }}</FieldLabel>
        </FieldContent>
    </Field>
</template>

<style></style>
