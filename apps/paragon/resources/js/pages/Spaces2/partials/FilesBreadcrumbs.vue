<script setup lang="ts">import { Link } from "@inertiajs/vue3";
import { computed } from "vue";
import { ChevronDown, Folder, FolderPlus, FolderUp, Search, Upload } from "@lucide/vue";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { getFolderPath } from "@/lib/paragon";
import type { Space, SpaceCollection, SpaceFileActions, SpaceFolder, SpaceItem } from "@/types/space";
import type { BreadcrumbItem as BreadcrumbItemData } from "@/types/navigation";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbResponsive } from "workspace-packages/ui/breadcrumb";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";

const props = defineProps<{
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    searchTitle?: string
    folders: SpaceFolder[]
    isTrash: boolean
    fileActions: SpaceFileActions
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
        <Search v-if="props.searchTitle" class="text-foreground-muted" aria-hidden="true" />
        <Folder v-else class="text-foreground-muted" />
        <BreadcrumbList v-if="props.searchTitle" class="min-w-0">
            <BreadcrumbItem class="min-w-0">
                <BreadcrumbPage class="truncate">{{ props.searchTitle }}</BreadcrumbPage>
            </BreadcrumbItem>
        </BreadcrumbList>

        <BreadcrumbResponsive v-else :items="breadcrumbs">
            <template #link="{ item }">
                <Link :href="item.href" preserve-state view-transition prefetch cache-tags="space" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}">{{ item.title }}</Link>
            </template>

            <template v-if="props.selectedCollection && !props.isTrash" #current="{ item, measuring }">
                <Button v-if="measuring" as="span" variant="ghost" variant-on-hover="ghost" size="sm" class="rounded-full text-sm px-0!">
                    <span>{{ item.title }}</span>
                    <ChevronDown aria-hidden="true" />
                </Button>

                <DropdownMenu v-else>
                    <DropdownMenuTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 rounded-full text-sm px-0!" :title="item.title" aria-current="page">
                            <span class="truncate">{{ item.title }}</span>
                            <ChevronDown aria-hidden="true" />
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="start">

                        <!-- Upload Files -->
                        <DropdownMenuItem :disabled="props.fileActions.uploadFiles.disabled" @select="props.fileActions.uploadFiles.run()">
                            <Upload aria-hidden="true" />
                            <span>Upload Files</span>
                        </DropdownMenuItem>

                        <!-- Upload Folder -->
                        <DropdownMenuItem :disabled="props.fileActions.uploadFolder.disabled" @select="props.fileActions.uploadFolder.run()">
                            <FolderUp aria-hidden="true" />
                            <span>Upload Folder</span>
                        </DropdownMenuItem>

                        <!-- New Folder -->
                        <DropdownMenuItem :disabled="props.fileActions.newFolder.disabled" @select="props.fileActions.newFolder.run()">
                            <FolderPlus aria-hidden="true" />
                            <span>New Folder</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </template>
        </BreadcrumbResponsive>
    </Breadcrumb>
</template>

<style></style>
