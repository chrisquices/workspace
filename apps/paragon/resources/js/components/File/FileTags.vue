<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { computed, reactive } from "vue";
import { Badge, type BadgeVariants } from "workspace-packages/ui/badge";
import type { FileTag } from "@/types/space";

const props = defineProps<{
    tags: readonly FileTag[]
    isActive: boolean
    disabled: boolean
    collapsible?: boolean
}>();

const emit = defineEmits<{
    select: [tag: FileTag]
}>();

const tagList = reactive({
    expanded: false,

    toggle(): void {
        tagList.expanded = !tagList.expanded;
    },
});

const hiddenTagCount = computed(function () {
    return Math.max(0, props.tags.length - 12);
});

const tagGroups = computed(function () {
    const variants = new Map<string, BadgeVariants["variant"]>([
        ["character", "blue"],
        ["copyright", "green"],
    ]);
    const tagsByCategory = Object.groupBy(
        props.tags,
        function (tag) {
            return tag.category;
        },
    );
    const firstCategories = ["character", "copyright", "general"];
    const otherCategories = Object
        .keys(tagsByCategory)
        .filter(function (category) {
            return category !== "meta" && !firstCategories.includes(category);
        });
    const categoryOrder = firstCategories.concat(otherCategories, "meta");

    return categoryOrder.flatMap(function (category) {
        const tags = tagsByCategory[category];

        if (!tags) return [];

        return [
            {
                category: category,
                tags: tags,
                variant: variants.get(category) ?? "secondary",
            },
        ];
    });
});

const visibleTagGroups = computed(function () {
    if (!props.collapsible || tagList.expanded) {
        return tagGroups.value;
    }

    let remaining = props.tags.length - hiddenTagCount.value;
    const groups: typeof tagGroups.value = [];

    for (const group of tagGroups.value) {
        if (remaining === 0) break;

        const tags = group.tags.slice(0, remaining);

        groups.push({
            category: group.category,
            tags: tags,
            variant: group.variant,
        });

        remaining -= tags.length;
    }

    return groups;
});
</script>

<template>
    <TransitionGroup :name="props.collapsible ? 'file-tags' : undefined" class="flex flex-col gap-1.5" tag="div">
        <p v-if="props.tags.length === 0" key="empty" class="text-sm text-foreground-subtle">No tags</p>

        <TransitionGroup
            v-for="group in visibleTagGroups"
            :key="`category-${group.category}`"
            :name="props.collapsible ? 'file-tags' : undefined"
            class="flex flex-wrap gap-1.5"
            tag="div"
            role="group"
            :aria-label="group.category">

            <!-- Tag -->
            <Badge
                v-for="tag in group.tags"
                :key="tag.name"
                :as="props.isActive ? 'button' : 'span'"
                :type="props.isActive ? 'button' : undefined"
                :variant="group.variant"
                class="group/tag relative"
                :class="{ 'editing-tag cursor-pointer': props.isActive }"
                :disabled="props.isActive && props.disabled"
                :aria-label="props.isActive ? `Remove ${tag.name}` : undefined"
                @click.exact="emit('select', tag)">
                {{ tag.name }}
                <Trash2 v-if="props.isActive" class="pointer-events-none absolute inset-0 z-10 size-full! bg-overlay p-1 text-foreground-muted opacity-0 group-hover/tag:opacity-100 group-focus-visible/tag:opacity-100" aria-hidden="true" />
            </Badge>
        </TransitionGroup>

        <!-- Expand or collapse tags -->
        <Badge
            v-if="props.collapsible && hiddenTagCount > 0"
            key="toggle"
            as="button"
            type="button"
            variant="outline"
            variant-on-hover="secondary"
            class="transition-[background-color,border-color,color,box-shadow] duration-100 ease-out motion-reduce:transition-none"
            :aria-label="tagList.expanded ? 'Show less' : `Show ${hiddenTagCount} more tags`"
            :aria-expanded="tagList.expanded"
            @click.exact="tagList.toggle">
            {{ tagList.expanded ? "Show less" : `Show ${hiddenTagCount} more` }}
        </Badge>
    </TransitionGroup>
</template>

<style scoped>
.file-tags-enter-active,
.file-tags-leave-active {
    transition: opacity 100ms ease-out;
}

.file-tags-leave-active {
    pointer-events: none;
}

.file-tags-enter-from,
.file-tags-leave-to {
    opacity: 0;
}

.file-tags-move {
    transition: transform 100ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
    .file-tags-enter-active,
    .file-tags-leave-active,
    .file-tags-move {
        transition: none;
    }
}
</style>
