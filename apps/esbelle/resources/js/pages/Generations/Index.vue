<script setup lang="ts">
import {Head, usePoll} from "@inertiajs/vue3";
import {LibraryBig} from "@lucide/vue";
import {computed, ref} from "vue";
import {Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle} from "@/components/Page";
import {usePreview} from "@/components/Preview";
import EmptyLibrary from "@/pages/Generations/partials/EmptyLibrary.vue";
import LibraryItems from "@/pages/Generations/partials/LibraryItems.vue";
import PromptSidebar from "@/pages/Generations/partials/PromptSidebar.vue";
import SidebarInformation from "@/pages/Generations/partials/SidebarInformation.vue";
import type {Generation, GenerationPagination} from "@/types/generation";

const props = defineProps<{
  items: Generation[]
  pagination: GenerationPagination
}>();

const selectedUuid = ref<string | null>(null);
const selectedGeneration = computed(function () {
  return props.items.find(function (item) {
    return item.uuid === selectedUuid.value;
  }) ?? null;
});

function selectGeneration(uuid: string): void {
  selectedUuid.value = uuid;
}

const preview = usePreview();

function openPreview(): void {
  const item = selectedGeneration.value;

  if (!item || item.status !== "succeeded" || !item.imageUrl || item.imageExpired) {
    return;
  }

  preview.open([
    {
      uid: item.uuid,
      name: item.prompt,
      type: "image",
      thumbnailUrl: item.imageUrl,
      source: item.imageUrl,
    },
  ], item.uuid);
}

usePoll(5000, {
  only: ["items", "pagination"],
});

</script>

<template>
  <Head title="Generations"/>

  <Page class="flex-col lg:flex-row">

    <PageAside class="border-b border-border lg:border-r lg:border-b-0">
      <PromptSidebar/>
    </PageAside>

    <PageMain>
      <PageSection>
        <PageSectionHeading class="border-b border-border">
          <PageSectionHeadingTitle as="h1" class="font-medium tracking-wide">
            <LibraryBig class="size-4 shrink-0" aria-hidden="true"/>
            <span>Library</span>
          </PageSectionHeadingTitle>
          <PageSectionHeadingActions>
            <span class="text-sm text-foreground-muted">{{ props.pagination.total }} images</span>
          </PageSectionHeadingActions>
        </PageSectionHeading>

        <PageSectionContent>
          <LibraryItems v-if="props.items.length" :items="props.items" :selected-uuid="selectedUuid" @select="selectGeneration"/>
          <EmptyLibrary v-else/>
        </PageSectionContent>
      </PageSection>
    </PageMain>

    <PageAside v-if="selectedGeneration" class="max-h-[50svh] border-t border-border lg:max-h-none lg:border-t-0 lg:border-l">
      <SidebarInformation @preview="openPreview" :item="selectedGeneration"/>
    </PageAside>
  </Page>
</template>

<style></style>
