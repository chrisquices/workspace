<script setup lang="ts">
import { Tree } from "@/components/primitives/tree";

type TreeNode = NonNullable<InstanceType<typeof Tree>["$props"]["nodes"]>[number];

const emit = defineEmits<{
    activate: [node: TreeNode]
}>();
</script>

<template>
    <Tree
        class="[--tree-base-indent:calc(var(--spacing)*4)] [&_[data-tree-id]]:relative [&_[data-tree-id]]:rounded-none"
        @activate="emit('activate', $event)">
        <template v-if="$slots.contextMenu" #contextMenu="{ node }">
            <slot name="contextMenu" :node="node" />
        </template>
    </Tree>
</template>

<style></style>
