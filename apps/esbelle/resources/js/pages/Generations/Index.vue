<script setup lang="ts">
import {Head, usePoll} from "@inertiajs/vue3";
import {LibraryBig} from "@lucide/vue";
import {computed, ref, useTemplateRef} from "vue";
import {Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle} from "@/components/Page";
import EmptyLibrary from "@/pages/Generations/partials/EmptyLibrary.vue";
import DeleteGenerationDialog from "@/pages/Generations/partials/DeleteGenerationDialog.vue";
import GenerationDetailsDialog from "@/pages/Generations/partials/GenerationDetailsDialog.vue";
import LibraryItems from "@/pages/Generations/partials/LibraryItems.vue";
import PromptSidebar from "@/pages/Generations/partials/PromptSidebar.vue";
import type {Generation, GenerationFilters} from "@/types/generation";

const props = defineProps<{
  generations: Generation[]
  filters: GenerationFilters
}>();

const selectedUuid = ref<string | null>(null);
const selectedGeneration = computed(function () {
  return props.generations.find(function (generation) { return generation.uuid === selectedUuid.value; }) ?? null;
});
let selectionTrigger: HTMLElement | null = null;

function selectGeneration(uuid: string): void {
  selectionTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  selectedUuid.value = uuid;
}

function restoreSelectionFocus(event: Event): void {
  event.preventDefault();
  selectionTrigger?.focus();
}

const deleteGenerationDialog = useTemplateRef<InstanceType<typeof DeleteGenerationDialog>>("deleteGenerationDialog");
const promptSidebar = useTemplateRef<InstanceType<typeof PromptSidebar>>("promptSidebar");

function retrySelectedGeneration(generation: Generation): void {
  if (!promptSidebar.value || promptSidebar.value.busy) return;

  selectedUuid.value = null;
  void promptSidebar.value.retryGeneration(generation);
}

usePoll(5000, {
  only: ["generations"],
});

</script>

<template>
  <Head title="Generations"/>

  <Page class="flex-col lg:flex-row">
    <PageAside class="border-b border-border lg:border-r lg:border-b-0">
      <PromptSidebar ref="promptSidebar"/>
    </PageAside>

    <PageMain>
      <PageSection>
        <PageSectionHeading class="border-b border-border">
          <PageSectionHeadingTitle as="h1" class="font-medium tracking-wide">
            <LibraryBig class="size-4 shrink-0" aria-hidden="true"/>
            <span>Library</span>
          </PageSectionHeadingTitle>
          <PageSectionHeadingActions>
            <span class="text-sm text-foreground-muted">{{ props.generations.length }} images</span>
          </PageSectionHeadingActions>
        </PageSectionHeading>

        <PageSectionContent>
          <LibraryItems v-if="props.generations.length" :generations="props.generations" :selected-uuid="selectedUuid" :processing-delete="deleteGenerationDialog?.processing ?? false" :processing-retry="promptSidebar?.busy ?? true" @select="selectGeneration" @retry="promptSidebar?.retryGeneration($event)" @delete="deleteGenerationDialog?.show($event)"/>
          <EmptyLibrary v-else/>
        </PageSectionContent>
      </PageSection>
    </PageMain>
    <DeleteGenerationDialog ref="deleteGenerationDialog"/>
    <GenerationDetailsDialog :generation="selectedGeneration" :processing-retry="promptSidebar?.busy ?? true" :processing-delete="deleteGenerationDialog?.processing ?? false" @retry="retrySelectedGeneration" @delete="deleteGenerationDialog?.show($event)" @close="selectedUuid = null" @close-auto-focus="restoreSelectionFocus"/>
  </Page>
</template>

<style></style>
