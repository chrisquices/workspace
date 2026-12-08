<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { computed } from "vue";
import { Badge, type BadgeVariants } from "workspace-packages/ui/badge";
import type { FileTag } from "@/types/space";

const props = defineProps<{
    tags: readonly FileTag[]
    isActive: boolean
    disabled: boolean
}>();

const emit = defineEmits<{
    select: [tag: FileTag]
}>();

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
</script>

<template>
    <div class="flex flex-col gap-1.5">
        <p v-if="props.tags.length === 0" class="text-sm text-foreground-subtle">No tags</p>

        <div v-for="group in tagGroups" :key="group.category" class="flex flex-wrap gap-1.5" role="group" :aria-label="group.category">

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
                <Trash2 v-if="props.isActive" class="pointer-events-none absolute inset-0 z-10 size-full! bg-black/50 p-1 text-foreground-muted opacity-0 group-hover/tag:opacity-100 group-focus-visible/tag:opacity-100" aria-hidden="true" />
            </Badge>
        </div>
    </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .editing-tag {
        animation: tag-wiggle 280ms ease-in-out infinite alternate;
    }

    .editing-tag:nth-child(even) {
        animation-direction: alternate-reverse;
    }
}

@keyframes tag-wiggle {
    from {
        transform: rotate(-1.5deg);
    }

    to {
        transform: rotate(1.5deg);
    }
}
</style>
