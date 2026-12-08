<script setup lang="ts">
import { Pencil } from "@lucide/vue";
import { computed, reactive } from "vue";
import { Badge, type BadgeVariants } from "workspace-packages/ui/badge";
import type { FileTag } from "@/types/space";

const props = defineProps<{
    tags: readonly FileTag[]
}>();

const tagEditing = reactive({
    active: false,

    toggle(): void {
        tagEditing.active = !tagEditing.active;
    },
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
</script>

<template>
    <div class="flex flex-col gap-1.5">
        <p v-if="props.tags.length === 0" class="text-sm text-foreground-subtle">No tags</p>

        <div v-for="(group, index) in tagGroups" :key="group.category" class="flex flex-wrap gap-1.5" role="group" :aria-label="group.category">

            <!-- Tag -->
            <Badge
                v-for="tag in group.tags"
                :key="tag.name"
                as="span"
                :variant="group.variant"
                :class="{ 'editing-tag cursor-pointer': tagEditing.active }">
                {{ tag.name }}
            </Badge>

            <!-- Edit tags -->
            <Badge
                v-if="index === tagGroups.length - 1"
                as="button"
                type="button"
                variant="secondary"
                size="icon-sm"
                class="rounded-full aria-pressed:ring-1 aria-pressed:ring-ring"
                aria-label="Edit tags"
                :aria-pressed="tagEditing.active"
                @click.exact="tagEditing.toggle">
                <Pencil aria-hidden="true" />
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
