<script setup lang="ts">
import { computed } from 'vue';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import { Checkbox } from 'workspace-packages/ui/checkbox';
import { Textarea } from 'workspace-packages/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'workspace-packages/ui/select';
const props = defineProps<{
    id: string;
    label: string;
    modelValue: any;
    type?: string;
    min?: number;
    max?: number;
    step?: number;
    options?: {
        label: string;
        value: string;
    }[];
}>();
const emit = defineEmits<{
    'update:modelValue': [
        value: any
    ];
}>();
const value = computed(function() {
    return String(props.modelValue ?? '');
});
function update(value: any) {
    emit('update:modelValue', (props.type ?? 'number') === 'number' ? Number(value) : value);
}
</script>
<template>
    <div :class="[
        'editor-field',
        props.type === 'checkbox' ? 'checkbox-field' : '',
    ]">
        <Label :for="props.id">{{ props.label }}</Label>

        <!-- Value selection -->
        <Select v-if="props.type === 'select'" :model-value="value" @update:model-value="update">
            <SelectTrigger :id="props.id" class="editor-select">
                <SelectValue />
            </SelectTrigger>

            <SelectContent class="editor-select-menu">

                <!-- Option -->
                <SelectItem v-for="option in props.options" :key="option.value" :value="option.value">{{ option.label }}</SelectItem>
            </SelectContent>
        </Select>

        <!-- Toggle -->
        <Checkbox v-else-if="props.type === 'checkbox'" :id="props.id" :model-value="!!props.modelValue" @update:model-value="update" />

        <!-- Text content -->
        <Textarea v-else-if="props.type === 'textarea'" :id="props.id" :model-value="value" @update:model-value="update" />

        <!-- Field value -->
        <Input
            v-else
            :id="props.id"
            :type="props.type || 'number'"
            :model-value="props.modelValue"
            :min="props.min"
            :max="props.max"
            :step="props.step || 1"
            class="editor-input"
            @update:model-value="update" />
    </div>
</template>
