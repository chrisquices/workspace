<script setup lang="ts">
import { computed } from "vue";
import { Link } from "@inertiajs/vue3";
import { ChevronRight } from "@lucide/vue";
import { TreeItem } from "reka-ui";
import type { FlattenedItem, TreeItemSelectEvent } from "reka-ui";
import { sidebarMenuButtonVariants } from "#ui/primitives/sidebar/index.js";
import { cn } from "#ui/utils.js";
import { Button } from "#ui/primitives/button/index.js";

type RowToggleDetail = { originalEvent: Event };

defineOptions({
    name: "TreeNode",
});

interface TreeItemData extends Record<string, unknown> {
    id: string
    label: string
    linkProps?: { href: string } & Record<string, unknown>
    icon?: unknown
    activeIcon?: unknown
    count?: number | string
    defaultOpen?: boolean
    selectionDisabled?: boolean
    children?: TreeItemData[]
}

const props = defineProps<{
    item: FlattenedItem<TreeItemData>
    prefetch?: boolean
}>();
const emit = defineEmits<{ activate: [node: TreeItemData] }>();

const node = computed(function () {
    return props.item.value;
});
const baseIndent = "var(--tree-base-indent, calc(var(--spacing) * 6))";
const paddingLeft = computed(function () {
    return `calc(${baseIndent} + ${(props.item.level - 1) * 1.25}rem)`;
});

function activateNode(event: TreeItemSelectEvent<TreeItemData>): void {
    if (node.value.selectionDisabled) {
        event.preventDefault();

        return;
    }

    const original = event.detail.originalEvent;

    if (original.type === "click" && (original.detail > 1 || (original.target instanceof Element && original.target.closest("a[href]")))) {
        event.preventDefault();

        return;
    }

    emit("activate", node.value);
}

function preventRowToggle(event: CustomEvent<RowToggleDetail>): void {
    if (event.detail.originalEvent.type === "click") {
        event.preventDefault();
    }
}
</script>

<template>
    <TreeItem
        v-slot="{ isSelected, isExpanded, isDisabled, handleToggle }"
        v-bind="item.bind"
        as-child
        @select="activateNode"
        @toggle="preventRowToggle"
    >
        <li
            :data-tree-id="node.id"
            :aria-disabled="node.selectionDisabled || undefined"
            :style="{ paddingLeft: paddingLeft }"
            :class="cn(sidebarMenuButtonVariants({ isActive: isSelected }), 'group gap-2 border-0', node.selectionDisabled && 'cursor-not-allowed opacity-50 aria-disabled:pointer-events-auto')"
            @dblclick.stop="item.hasChildren && !isDisabled && handleToggle()"
        >
            <span
                v-for="depthLineIndex in item.level - 1"
                :key="depthLineIndex"
                aria-hidden="true"
                class="absolute inset-y-0 w-px bg-foreground-muted/20"
                :style="{ left: `calc(${baseIndent} + ${0.4375 + (depthLineIndex - 1) * 1.25}rem)` }"
            />

            <span v-if="node.activeIcon" class="grid size-4 shrink-0 place-items-center text-foreground-subtle" aria-hidden="true">
                <component
                    :is="node.icon"
                    v-if="node.icon"
                    class="col-start-1 row-start-1 transition-opacity duration-150 motion-reduce:transition-none"
                    :class="{'opacity-0': isExpanded || isSelected}" />
                <component
                    :is="node.activeIcon"
                    class="col-start-1 row-start-1 transition-opacity duration-150 motion-reduce:transition-none"
                    :class="{'opacity-0': !isExpanded && !isSelected}" />
            </span>
            <component :is="node.icon" v-else-if="node.icon" class="size-4 shrink-0" />
            <Link
                v-if="prefetch && node.linkProps && !node.selectionDisabled && !isDisabled"
                v-bind="node.linkProps"
                prefetch
                :tabindex="-1"
                class="flex-1 truncate after:absolute after:inset-0"
                @click.capture="$event.detail > 1 && $event.preventDefault()"
            >{{ node.label }}</Link>
            <span v-else class="flex-1 truncate">{{ node.label }}</span>
            <small v-if="node.count !== undefined" class="shrink-0 text-xs text-foreground-subtle">{{ node.count }}</small>

            <Button
                v-if="item.hasChildren"
                type="button"
                variant="ghost"
                variant-on-hover="ghost"
                size="icon-sm"
                class="relative"
                :tabindex="-1"
                :disabled="isDisabled"
                :aria-label="`${isExpanded ? 'Collapse' : 'Expand'} ${node.label}`"
                :aria-expanded="isExpanded"
                @pointerdown.stop.prevent
                @click.stop="handleToggle"
                @dblclick.stop
            >
                <ChevronRight
                    aria-hidden="true"
                    class="shrink-0 transition-transform duration-100 group-data-[expanded]:rotate-90 text-foreground-subtle stroke-2"
                />
            </Button>
        </li>
    </TreeItem>
</template>
