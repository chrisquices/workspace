<script setup lang="ts">
import { Head, usePage } from "@inertiajs/vue3";
import { AudioLines, Database, Files, Film, Frame, Images } from "@lucide/vue";
import { computed } from "vue";
import { Grid, GridItem } from "workspace-packages/ui/grid";
import { SpaceCard } from "@/components/SpaceCard";
import { show } from "@/routes/spaces";

const page = usePage();

// The space resource currently provides only the name, UID and allowed extensions.
const previews = [
    { type: "Multimedia", icon: Images, color: "green", description: "Photography, field notes and visual references." },
    { type: "File type specific", icon: Film, color: "purple", description: "Video cuts, motion studies and final exports." },
    { type: "Database", icon: Database, color: "blue", description: "Structured records for the studio archive." },
    { type: "File type specific", icon: AudioLines, color: "orange", description: "Sound effects, ambient loops and live sessions." },
    { type: "File type specific", icon: Files, color: "yellow", description: "Creative briefs, contracts and project notes." },
    { type: "Multimedia", icon: Frame, color: "red", description: "A shared home for work in progress." },
];

const spaces = computed(() => page.props.spaces.map((space, index) => ({
    ...previews[index % previews.length],
    uid: space.uid,
    name: space.name,
    href: show(`sp-${space.uid}`),
})));
</script>

<template>
    <Head title="Spaces" />

    <section class="relative z-10 h-[calc(100dvh-var(--topbar-height))] min-w-0 flex-1 overflow-y-auto px-5 py-8 sm:px-10 lg:px-14 lg:py-14">
        <header class="mb-8 flex items-baseline gap-3">
            <h1 class="text-3xl font-semibold tracking-tight">Spaces</h1>
            <span class="text-foreground-subtle text-sm tabular-nums">{{ spaces.length }}</span>
        </header>

        <Grid item-size="19rem" gap="lg">
            <GridItem v-for="space in spaces" :key="space.uid" class="overflow-visible">
                <SpaceCard
                    ref="spaceCard"
                    :key="`space-card-${space.uid}`"
                    :name="space.name"
                    :description="space.description"
                    :type="space.type"
                    :icon="space.icon"
                    :color="space.color"
                    :href="space.href" />
            </GridItem>
        </Grid>
    </section>
</template>
