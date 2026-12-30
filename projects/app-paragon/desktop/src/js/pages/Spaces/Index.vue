<script setup lang="ts">
import { files } from "@/lib/file-actions";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/primitives/context-menu";
import { spaceIcon, spaceTypes } from "@/pages/Spaces/space-settings";
import { Lens } from "@lucide/vue";
import type { FolderEntry } from "@/types/bridge";
import { Grid, GridItem, GridItemContent } from "@/components/primitives/grid";
import { Page, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/blocks/page";
import { SpaceCard } from "@/components/blocks/space-card";

const props = defineProps<{
    spaces: FolderEntry[],
    busy: boolean,
    error: string
}>();

const emit = defineEmits<{ select: [name: string], settings: [space: FolderEntry] }>();
</script>

<template>
    <Page key="page">
        <PageMain>
            <PageSection>
                <PageSectionHeading class="border-b border-border">
                    <PageSectionHeadingTitle class="me-auto">
                        <Lens class="size-4" aria-hidden="true" />
                        <span>Spaces</span>
                    </PageSectionHeadingTitle>
                </PageSectionHeading>

                <PageSectionContent content-class="p-4">

                    <!-- Spaces -->
                    <p v-if="error" class="m-auto text-sm" role="alert">{{ error }}</p>
                    <p v-else-if="!busy && !spaces.length" class="m-auto text-sm text-foreground-muted">No spaces yet</p>
                    <Grid v-else item-size="19rem" gap="lg" :aria-busy="busy">
                        <GridItem v-for="space in spaces" :key="space.name" class="overflow-visible">

                            <!-- Space card -->
                            <GridItemContent class="h-full aspect-auto overflow-visible">
                                <ContextMenu>
                                    <ContextMenuTrigger as-child>
                                        <SpaceCard
                                            ref="spaceCard"
                                            :type="spaceTypes[space.spaceType ?? 'multimedia'].label"
                                            :name="space.name"
                                            :profile-image-url="space.profileImageUrl"
                                            :banner-image-url="space.bannerImageUrl"
                                            :color="space.color ?? 'blue'"
                                            :icon="spaceIcon(space.icon)"
                                            :description="space.description"
                                            @settings="emit('settings', space)"
                                            @select="emit('select', space.name)" />
                                    </ContextMenuTrigger>

                                    <ContextMenuContent>
                                        <!-- New Collection -->
                                        <ContextMenuItem @select="files.create(space.name)">
                                            <span>New Collection</span>
                                        </ContextMenuItem>

                                        <!-- Rename Space -->
                                        <ContextMenuItem @select="files.rename(space.name)">
                                            <span>Rename Space</span>
                                        </ContextMenuItem>

                                        <!-- Move Space to Trash -->
                                        <ContextMenuItem @select="files.confirmTrash([space.name])">
                                            <span>Move Space to Trash</span>
                                        </ContextMenuItem>
                                    </ContextMenuContent>
                                </ContextMenu>
                            </GridItemContent>
                        </GridItem>
                    </Grid>
                </PageSectionContent>
            </PageSection>
        </PageMain>
    </Page>

    <!-- <DialogSpaceSettings ref="dialogSpaceSettings" key="dialog-space-settings" /> -->
</template>

<style></style>
