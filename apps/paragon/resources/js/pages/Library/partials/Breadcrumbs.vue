<script setup lang="ts">
import {Link} from '@inertiajs/vue3';
import {ChevronDown, FileUp, FolderPlus, FolderUp} from '@lucide/vue';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'workspace-packages/ui/dropdown-menu';
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from 'workspace-packages/ui/breadcrumb';
import type {BreadcrumbItem as BreadcrumbItemData} from '@/types/navigation';

const props = defineProps<{
  breadcrumbs: BreadcrumbItemData[];
  sortBy: string;
  sortDirection: string;
}>();
const emit = defineEmits<{
  newFolder: [];
  uploadFiles: [];
  uploadFolder: [];
}>();
</script>

<template>

  <!-- Library path -->
  <Breadcrumb>
    <BreadcrumbList class="text-base">
      <template v-for="breadcrumb in props.breadcrumbs.slice(0, -1)" :key="String(breadcrumb.href)">

        <!-- Parent folder -->
        <BreadcrumbItem>
          <BreadcrumbLink as-child>
            <Link :href="breadcrumb.href" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}">{{ breadcrumb.title }}</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>

        <!-- Separator -->
        <BreadcrumbSeparator/>
      </template>

      <!-- Current folder -->
      <BreadcrumbItem>
        <BreadcrumbPage>{{ props.breadcrumbs.at(-1)?.title }}</BreadcrumbPage>
      </BreadcrumbItem>

      <!-- Separator -->
      <BreadcrumbSeparator/>

      <!-- New -->
      <BreadcrumbItem>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <BreadcrumbLink as="button" type="button" class="inline-flex cursor-pointer items-center gap-1">
              New
              <ChevronDown   class="size-3"/>
            </BreadcrumbLink>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <!-- New Folder -->
            <DropdownMenuItem @select="emit('newFolder')">
              <FolderPlus/>
              New Folder
            </DropdownMenuItem>
            <!-- Upload File -->
            <DropdownMenuItem @select="emit('uploadFiles')">
              <FileUp/>
              Upload File
            </DropdownMenuItem>
            <!-- Upload Folder -->
            <DropdownMenuItem @select="emit('uploadFolder')">
              <FolderUp/>
              Upload Folder
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </BreadcrumbItem>
    </BreadcrumbList>
  </Breadcrumb>
</template>
