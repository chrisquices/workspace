<script setup lang="ts">
import { Search, X } from "@lucide/vue";
import { useTemplateRef } from "vue";
import { Form } from "@/components/primitives/form";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/primitives/input-group";

const query = defineModel<string>("search", {
    required: true,
});

const emit = defineEmits<{ exit: [] }>();

const inputGroupInput = useTemplateRef<InstanceType<typeof InputGroupInput>>("inputGroupInput");

function clear() {
    query.value = "";
}

defineExpose({
    clear: clear,

    focus(): void {
        const input = inputGroupInput.value?.$el;

        if (!(input instanceof HTMLInputElement)) return;

        input.focus();
        input.select();
    },
});
</script>

<template>

    <!-- Search items -->
    <Form class="w-64 min-w-0" role="search" @submit.prevent>
        <InputGroup size="sm">
            <InputGroupAddon>
                <Search aria-hidden="true" />
            </InputGroupAddon>

            <InputGroupInput
                ref="inputGroupInput"
                type="search"
                class="[&::-webkit-search-cancel-button]:hidden"
                :model-value="query"
                placeholder="Search items…"
                maxlength="255"
                aria-label="Search items"
                @update:model-value="query = String($event)"
                @keydown.esc.exact.stop.prevent="clear();
                                                 emit('exit')" />

            <InputGroupAddon v-if="query" align="inline-end">

                <!-- Clear search -->
                <InputGroupButton type="button" size="icon-sm" aria-label="Clear search" @click.exact="clear()">
                    <X aria-hidden="true" />
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>
    </Form>
</template>

<style></style>
