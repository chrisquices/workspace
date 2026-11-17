<script setup lang="ts">
import { Head, Link, usePoll } from "@inertiajs/vue3";
import { computed, ref } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from "@/components/Page";
import { usePreview } from "@/components/Preview";
import GridView from "@/pages/Generations/partials/GridView.vue";
import PromptSidebar from "@/pages/Generations/partials/PromptSidebar.vue";
import SidebarInformation from "@/pages/Generations/partials/SidebarInformation.vue";
import { index } from "@/routes/generations";
import type { Generation, GenerationPagination } from "@/types/generation";

const props = defineProps<{
    items: Generation[]
    pagination: GenerationPagination
}>();

// region --- Generation Selection ---------------------------------------------------------------------------------------

const selectedUuid = ref<string | null>(null);
const selectedGeneration = computed(function () {
    return props.items.find(function (item) {
        return item.uuid === selectedUuid.value;
    }) ?? null;
});

function selectGeneration(uuid: string): void {
    selectedUuid.value = uuid;
}

// endregion

// region --- Image Preview ----------------------------------------------------------------------------------------------

const preview = usePreview();

function openPreview(): void {
    const item = selectedGeneration.value;

    if (!item || item.status !== "succeeded" || !item.imageUrl || item.imageExpired) {
        return;
    }

    preview.open([{
        uid: item.uuid,
        name: item.prompt,
        type: "image",
        thumbnailUrl: item.imageUrl,
        source: item.imageUrl,
    }], item.uuid);
}

// endregion

// region --- Generation Status ------------------------------------------------------------------------------------------

usePoll(5000, { only: ["items", "pagination"] });

// endregion
</script>

<template>
    <Page class="flex-col lg:flex-row">
        <Head title="Generations" />
        <PageAside class="border-b border-border lg:border-r lg:border-b-0">
            <PromptSidebar />
        </PageAside>
        <PageMain>
            <PageSection>
                <PageSectionHeading>
                    <PageSectionHeadingTitle as="h1">Generations</PageSectionHeadingTitle>
                    <PageSectionHeadingActions>
                        <span class="text-sm text-foreground-muted">{{ props.pagination.total }} images</span>
                    </PageSectionHeadingActions>
                </PageSectionHeading>
                <PageSectionContent>
                    <GridView v-if="props.items.length" :items="props.items" :selected-uuid="selectedUuid" @select="selectGeneration" />
                    <div v-else class="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
                        <h2 class="text-lg font-medium">No generations yet</h2>
                        <p class="text-sm text-foreground-muted">Your generated images and their costs will appear here.</p>
                    </div>
                </PageSectionContent>
                <nav v-if="props.pagination.lastPage > 1" aria-label="Generation pages" class="flex items-center justify-between gap-4 border-t border-border p-4">
                    <Button v-if="props.pagination.currentPage > 1" as-child type="button" variant="secondary" size="sm">
                        <Link :href="index({ query: { page: props.pagination.currentPage - 1 } })" preserve-scroll>Previous</Link>
                    </Button>
                    <span class="text-sm text-foreground-muted">Page {{ props.pagination.currentPage }} of {{ props.pagination.lastPage }}</span>
                    <Button v-if="props.pagination.currentPage < props.pagination.lastPage" as-child type="button" variant="secondary" size="sm">
                        <Link :href="index({ query: { page: props.pagination.currentPage + 1 } })" preserve-scroll>Next</Link>
                    </Button>
                </nav>
            </PageSection>
        </PageMain>
        <PageAside v-if="selectedGeneration" class="max-h-[50svh] border-t border-border lg:max-h-none lg:border-t-0 lg:border-l">
            <SidebarInformation :item="selectedGeneration" @preview="openPreview" />
        </PageAside>
    </Page>
</template>
