<script setup lang="ts">
import type { ListboxGroupProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { ListboxGroup, ListboxGroupLabel, useId } from "reka-ui";
import { computed, onMounted, onUnmounted } from "vue";
import { Caption } from "#ui/primitives/caption/index.js";
import { cn } from "#ui/utils.js";
import { provideCommandGroupContext, useCommand } from "#ui/primitives/command/index.js";

const props = defineProps<ListboxGroupProps & {
    class?: HTMLAttributes["class"]
    heading?: string
}>();

const delegatedProps = reactiveOmit(props, "class");

const { allGroups, filterState } = useCommand();
const id = useId();

const isRender = computed(() => !filterState.search ? true : filterState.filtered.groups.has(id));

provideCommandGroupContext({
    id: id,
});
onMounted(function () {
    if (!allGroups.value.has(id)) {
        allGroups.value.set(id, new Set());
    }
});
onUnmounted(function () {
    allGroups.value.delete(id);
});
</script>

<template>
    <ListboxGroup
        v-bind="delegatedProps"
        :id="id"
        data-slot="command-group"
        :class="cn('text-foreground overflow-hidden p-2 space-y-2', props.class)"
        :hidden="isRender ? undefined : true"
    >
        <ListboxGroupLabel v-if="heading" as-child data-slot="command-group-heading">
            <Caption class="px-2.5 pb-1 pt-2">
                {{ heading }}
            </Caption>
        </ListboxGroupLabel>
        <slot />
    </ListboxGroup>
</template>
