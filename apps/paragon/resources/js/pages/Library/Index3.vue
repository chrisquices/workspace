<script setup lang="ts">
import type {LibraryFolder, LibraryItem} from "@/types/library";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";

const props = defineProps<{
  items?: LibraryItem[]
  folders: LibraryFolder[]
  currentFolder: string | null
  isTrash: boolean
  search: string
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
  folderPath: LibraryItem[]
  breadcrumbs: BreadcrumbItemData[]
  albumPath?: { label: string, href?: string }[]
}>();

</script>

<template>

</template>

<style>
</style>
