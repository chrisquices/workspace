<script setup lang="ts">
import type {SpaceFolder, SpaceItem} from "@/types/space";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";

const props = defineProps<{
  items?: SpaceItem[]
  folders: SpaceFolder[]
  currentFolder: string | null
  isTrash: boolean
  search: string
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
  folderPath: SpaceItem[]
  breadcrumbs: BreadcrumbItemData[]
  albumPath?: { label: string, href?: string }[]
}>();

</script>

<template>

</template>

<style>
</style>
