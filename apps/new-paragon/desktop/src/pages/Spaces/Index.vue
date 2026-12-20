<script setup lang="ts">
import { Head, usePage } from "@inertiajs/vue3";
import { icons, Lens } from "@lucide/vue";
import { reactive, useTemplateRef } from "vue";
import { Grid, GridItem, GridItemContent } from "@/components/primitives/grid";
import { Page, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/blocks/page";
import { SpaceCard } from "@/components/blocks/space-card";
import DialogSpaceSettings from "@/pages/Spaces/partials/DialogSpaceSettings.vue";
import { show } from "@/routes/spaces";

const gallery = reactive({
    page: usePage(),
});

const dialogSpaceSettings = useTemplateRef<InstanceType<typeof DialogSpaceSettings>>("dialogSpaceSettings");
</script>

<template>
    <Head title="Spaces" />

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
                    <Grid item-size="19rem" gap="lg">
                        <GridItem v-for="space in gallery.page.props.spaces" :key="space.uid" class="overflow-visible">

                            <!-- Space card -->
                            <GridItemContent class="h-full aspect-auto overflow-visible">
                                <SpaceCard
                                    ref="spaceCard"
                                    :key="`space-card-${space.uid}`"
                                    :type="gallery.page.props.config.spaceTypes[space.type]?.label ?? space.type"
                                    :name="space.name"
                                    :href="show(`sp-${space.uid}`)"
                                    :profile-image-url="space.profileImageUrl"
                                    :banner-image-url="space.bannerImageUrl"
                                    :color="space.color"
                                    :icon="icons[space.icon as keyof typeof icons] ?? icons.Lens"
                                    :description="space.description"
                                    @settings="dialogSpaceSettings?.show(space)" />
                            </GridItemContent>
                        </GridItem>
                    </Grid>
                </PageSectionContent>
            </PageSection>
        </PageMain>
    </Page>

    <DialogSpaceSettings ref="dialogSpaceSettings" key="dialog-space-settings" />
</template>

<style></style>
