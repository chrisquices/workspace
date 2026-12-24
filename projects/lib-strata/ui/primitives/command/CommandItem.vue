<script setup lang="ts">
import type { ListboxItemEmits, ListboxItemProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit, useCurrentElement } from "@vueuse/core";
import { ListboxItem, useForwardPropsEmits, useId } from "reka-ui";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { cn } from "#ui/utils.js";
import { useCommand, useCommandGroup } from "#ui/primitives/command/index.js";

const props = defineProps<ListboxItemProps & { class?: HTMLAttributes["class"] }>();
const emits = defineEmits<ListboxItemEmits>();

const delegatedProps = reactiveOmit(props, "class");

const forwarded = useForwardPropsEmits(delegatedProps, emits);

const id = useId();
const { filterState, allItems, allGroups } = useCommand();
const groupContext = useCommandGroup();

const isRender = computed(() => {
    if (!filterState.search) {
        return true;
    } else {
        const filteredCurrentItem = filterState.filtered.items.get(id);

        // If the filtered items is undefined means not in the all times map yet

        // Do the first render to add into the map
        if (filteredCurrentItem === undefined) {
            return true;
        }

        // Check with filter
        return filteredCurrentItem > 0;
    }
});

const itemRef = ref();
const currentElement = useCurrentElement(itemRef);

onMounted(function () {
    if (!(currentElement.value instanceof HTMLElement)) {
        return;
    }

    // textValue to perform filter
    allItems.value.set(id, currentElement.value.textContent ?? (props.value?.toString() ?? ""));

    const groupId = groupContext?.id;

    if (groupId) {
        if (!allGroups.value.has(groupId)) {
            allGroups.value.set(groupId, new Set([id]));
        } else {
            allGroups.value
                .get(groupId)
                ?.add(id);
        }
    }
});
onUnmounted(function () {
    allItems.value.delete(id);
});
</script>

<template>
    <ListboxItem
        v-if="isRender"
        v-bind="forwarded"
        :id="id"
        ref="itemRef"
        data-slot="command-item"
        :class="cn(
            'border border-transparent min-h-control-height relative flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4',
            'hover:bg-accent/10 focus:bg-accent/10 data-[highlighted]:bg-accent/10',
            props.class,
        )"
        @select="() => {
            filterState.search = ''
        }"
    >
        <slot />
    </ListboxItem>
</template>
