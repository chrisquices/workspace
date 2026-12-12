<script setup lang="ts">
import { Head, usePage } from "@inertiajs/vue3";
import { icons } from "@lucide/vue";
import { useTemplateRef } from "vue";
import { Grid, GridItem } from "workspace-packages/ui/grid";
import { SpaceCard } from "@/components/SpaceCard";
import DialogSpaceSettings from "@/pages/Spaces/partials/DialogSpaceSettings.vue";
import { show } from "@/routes/spaces";

const page = usePage();
const dialogSpaceSettings = useTemplateRef<InstanceType<typeof DialogSpaceSettings>>("dialogSpaceSettings");
</script>

<template>
    <Head title="Spaces" />

    <section class="relative z-10 h-[calc(100dvh-var(--topbar-height))] min-w-0 flex-1 overflow-y-auto px-5 py-8 sm:px-10 lg:px-14 lg:py-14">
        <header class="mb-8 flex items-baseline gap-3">
            <h1 class="text-3xl font-semibold tracking-tight">Spaces</h1>
            <span class="text-foreground-subtle text-sm tabular-nums">{{ page.props.spaces.length }}</span>
        </header>

        <Grid item-size="19rem" gap="lg">
            <GridItem v-for="space in page.props.spaces" :key="space.uid" class="overflow-visible">
                <SpaceCard
                    ref="spaceCard"
                    :key="`space-card-${space.uid}`"
                    :name="space.name"
                    :description="space.description"
                    :type="page.props.config.spaceTypes[space.type]?.label ?? space.type"
                    :icon="icons[space.icon as keyof typeof icons] ?? icons.LibraryBig"
                    :profile-image-url="space.profileImageUrl"
                    :banner-image-url="space.bannerImageUrl"
                    :color="space.color"
                    :href="show(`sp-${space.uid}`)"
                    @settings="dialogSpaceSettings?.show(space)" />
            </GridItem>
        </Grid>
    </section>

    <DialogSpaceSettings ref="dialogSpaceSettings" key="dialog-space-settings" />
</template>
