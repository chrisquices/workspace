<script setup lang="ts">
import { Head, usePage } from "@inertiajs/vue3";
import { icons, Lens } from "@lucide/vue";
import { useTemplateRef } from "vue";
import { Grid, GridItem } from "workspace-packages/ui/grid";
import { Page, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import { SpaceCard } from "@/components/SpaceCard";
import DialogSpaceSettings from "@/pages/Spaces/partials/DialogSpaceSettings.vue";
import { show } from "@/routes/spaces";

const page = usePage();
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
                    <Grid item-size="19rem" gap="lg">
                        <GridItem v-for="space in page.props.spaces" :key="space.uid" class="overflow-visible">
                            <SpaceCard
                                ref="spaceCard"
                                :key="`space-card-${space.uid}`"
                                :name="space.name"
                                :description="space.description"
                                :type="page.props.config.spaceTypes[space.type]?.label ?? space.type"
                                :icon="icons[space.icon as keyof typeof icons] ?? icons.Lens"
                                :profile-image-url="space.profileImageUrl"
                                :banner-image-url="space.bannerImageUrl"
                                :color="space.color"
                                :href="show(`sp-${space.uid}`)"
                                @settings="dialogSpaceSettings?.show(space)" />
                        </GridItem>
                    </Grid>
                </PageSectionContent>
            </PageSection>
        </PageMain>
    </Page>

    <DialogSpaceSettings ref="dialogSpaceSettings" key="dialog-space-settings" />
</template>
