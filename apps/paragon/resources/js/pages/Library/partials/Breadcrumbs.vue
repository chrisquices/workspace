<script setup lang="ts">
import {Link} from '@inertiajs/vue3';
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from 'workspace-packages/ui/breadcrumb';
import type {BreadcrumbItem as BreadcrumbItemData} from '@/types/navigation';

// region --- Breadcrumbs ------------------------------------------------------------------------------------------------------------------

const props = defineProps<{
  breadcrumbs: BreadcrumbItemData[];
  sortBy: string;
  sortDirection: string;
}>();

// endregion
</script>

<template>

  <!-- Library path -->
  <Breadcrumb>
    <BreadcrumbList class="text-xs">
      <template v-for="breadcrumb in props.breadcrumbs.slice(0, -1)" :key="String(breadcrumb.href)">

        <!-- Parent folder -->
        <BreadcrumbItem>
              <BreadcrumbLink as-child><Link :href="breadcrumb.href" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}" view-transition prefetch cache-tags="library">{{ breadcrumb.title }}</Link></BreadcrumbLink>
        </BreadcrumbItem>

        <!-- Separator -->
        <BreadcrumbSeparator/>
      </template>

      <!-- Current folder -->
      <BreadcrumbItem>
          <BreadcrumbPage>{{ props.breadcrumbs.at(-1)?.title }}</BreadcrumbPage>
      </BreadcrumbItem>

    </BreadcrumbList>
  </Breadcrumb>
</template>
