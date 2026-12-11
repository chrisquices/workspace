<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { computed } from "vue";
import { Badge, type BadgeVariants } from "workspace-packages/ui/badge";
import DialogAddFileTags from "@/components/File/DialogAddFileTags.vue";
import { useLocalPreference } from "@/lib/local-preferences";
import type { FileTag, SpaceItem } from "@/types/space";

const props = defineProps<{
    selectedFile?: Pick<SpaceItem, "uid">
    tags: readonly FileTag[]
    isActive: boolean
    disabled: boolean
}>();

const emit = defineEmits<{
    select: [tag: FileTag]
}>();

const expanded = useLocalPreference("file-tags.expanded");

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
    if (expanded.value || hiddenTagCount.value === 0) {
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
    <TransitionGroup name="file-tags" class="flex flex-col gap-1.5" tag="div">
        <div v-if="props.selectedFile" key="add-tag" class="flex flex-wrap gap-1.5">
            <DialogAddFileTags
                ref="dialogAddFileTags"
                :key="`dialog-add-file-tags-${props.selectedFile.uid}`"
                :uid="props.selectedFile.uid"
                :disabled="props.disabled" />
        </div>
        <TransitionGroup
            v-for="group in visibleTagGroups"
            :key="`category-${group.category}`"
            name="file-tags"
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
            v-if="hiddenTagCount > 0"
            key="toggle"
            as="button"
            type="button"
            variant="outline"
            variant-on-hover="secondary"
            class="transition-[background-color,border-color,color,box-shadow] duration-100 ease-out motion-reduce:transition-none"
            :aria-label="expanded ? 'Show less' : `Show ${hiddenTagCount} more tags`"
            :aria-expanded="expanded"
            @click.exact="expanded = !expanded">
            {{ expanded ? "Show less" : `Show ${hiddenTagCount} more` }}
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
