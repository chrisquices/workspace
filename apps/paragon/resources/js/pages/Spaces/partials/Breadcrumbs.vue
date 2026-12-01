<script setup lang="ts">import { Link } from "@inertiajs/vue3";
import { computed } from "vue";
import { Folder } from "@lucide/vue";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { getFolderPath } from "@/lib/paragon";
import type { Space, SpaceCollection, SpaceFolder, SpaceItem } from "@/types/space";
import type { BreadcrumbItem as BreadcrumbItemData } from "@/types/navigation";
import { Breadcrumb, BreadcrumbResponsive } from "workspace-packages/ui/breadcrumb";

const props = defineProps<{
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    folders: SpaceFolder[]
    isTrash: boolean
    sortBy: "name" | "type" | "size" | "created_at"
    sortDirection: "asc" | "desc"
}>();

const breadcrumbs = computed(function (): BreadcrumbItemData[] {
    const entries: BreadcrumbItemData[] = [];

    if (props.isTrash) {
        entries.push({
            title: "Trash",
            href: spaceTrash.url(`sp-${props.selectedSpace.uid}`),
        });

        return entries;
    }

    if (props.selectedCollection) {
        entries.push({
            title: props.selectedCollection.name,
            href: spaceShow.url(`co-${props.selectedCollection.uid}`),
        });
    }

    for (const folder of getFolderPath(props.folders, props.selectedFolder?.uid ?? null)) {
        entries.push({
            title: folder.name,
            href: spaceShow.url(`fo-${folder.uid}`),
        });
    }

    return entries;
}); </script>

<template>
    <Breadcrumb class="flex min-w-0 flex-1 items-center gap-2 text-foreground-muted">
        <Folder />
        <BreadcrumbResponsive class="text-base" :items="breadcrumbs">
            <template #link="{ item }">
                <Link :href="item.href" preserve-state view-transition prefetch cache-tags="space" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}">{{ item.title }}</Link>
            </template>

        </BreadcrumbResponsive>
    </Breadcrumb>
</template>

<style></style>
