<script setup lang="ts">
import { Head, Link, usePage } from "@inertiajs/vue3";
import { ArrowUpRight, AudioLines, Boxes, Camera, Check, Database, Ellipsis, Files, Film, Folder, Folders, Frame, Images, LayoutGrid, LibraryBig, Music, Palette, Pencil, Scan, Upload } from "@lucide/vue";
import { computed, onBeforeUnmount, ref } from "vue";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import { Input } from "workspace-packages/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "workspace-packages/ui/popover";
import SpaceCover from "./partials/SpaceCover.vue";
import { show } from "@/routes/spaces";

// region --- Space previews -----------------------------------------------------------------------------------------
const layouts = [
    { name: "Gallery", icon: LayoutGrid },
    { name: "Folders", icon: Folders },
    { name: "Focus", icon: Scan },
] as const;
const layout = ref<typeof layouts[number]["name"]>("Gallery");
const selected = ref(0);
const types = ["Multimedia", "File type specific", "Database"];
const icons = { Images, Film, Database, AudioLines, Files, Frame, Camera, Boxes, LibraryBig, Folder, Music, Palette };
const samples = [
    { name: "Gallery", type: 0, icon: "Images", tone: "green", description: "Photography, field notes and visual references." },
    { name: "Screening Room", type: 1, icon: "Film", tone: "purple", description: "Video cuts, motion studies and final exports." },
    { name: "Catalog", type: 2, icon: "Database", tone: "blue", description: "Structured records for the studio archive." },
    { name: "Field Recordings", type: 1, icon: "AudioLines", tone: "orange", description: "Sound effects, ambient loops and live sessions." },
    { name: "Documents", type: 1, icon: "Files", tone: "yellow", description: "Creative briefs, contracts and project notes." },
    { name: "Studio", type: 0, icon: "Frame", tone: "red", description: "A shared home for work in progress." },
] as const;
const source = usePage().props.spaces;
const spaces = ref((source.length ? source : samples).map((space, index) => {
    const sample = samples[index % samples.length];

    return {
        index,
        name: space.name,
        href: "uid" in space ? show(`sp-${space.uid}`) : null,
        description: sample.description as string,
        type: types[sample.type],
        motif: index % samples.length,
        icon: sample.icon as keyof typeof icons,
        image: "",
    };
}));
const visibleSpaces = computed(() => layout.value === "Focus" ? spaces.value.slice(selected.value, selected.value + 1) : spaces.value);

function focusSpace(index: number): void {
    selected.value = index;
    layout.value = "Focus";
}
// endregion

// region --- Avatar editing -----------------------------------------------------------------------------------------
const editingAvatar = ref<number | null>(null);

function changeAvatar(index: number, icon: keyof typeof icons, image = ""): void {
    const space = spaces.value[index];
    if (space.image) URL.revokeObjectURL(space.image);
    space.image = image;
    space.icon = icon;
    editingAvatar.value = null;
}

function chooseImage(index: number, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file?.type.startsWith("image/")) changeAvatar(index, spaces.value[index].icon, URL.createObjectURL(file));
}

onBeforeUnmount(() => {
    for (const space of spaces.value) {
        if (space.image) URL.revokeObjectURL(space.image);
    }
});
// endregion
</script>

<template>
    <Head title="Spaces" />

    <section class="relative z-10 h-[calc(100dvh-var(--topbar-height))] min-w-0 flex-1 overflow-y-auto">
        <div class="mx-auto max-w-11xl px-5 py-8 sm:px-10 lg:px-14 lg:py-14">
            <header class="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-baseline gap-3">
                    <h1 class="text-3xl font-semibold tracking-tight">Spaces</h1>
                    <span class="text-foreground-subtle text-sm tabular-nums">{{ spaces.length }}</span>
                </div>

                <div role="group" aria-label="Preview layout" class="flex gap-1 rounded-xl border border-foreground/10 bg-background/50 p-1">
                    <Button
                        v-for="view in layouts"
                        :key="view.name"
                        type="button"
                        :variant="layout === view.name ? 'secondary' : 'ghost'"
                        size="sm"
                        :class="{ 'text-foreground-subtle': layout !== view.name }"
                        :aria-pressed="layout === view.name"
                        @click="layout = view.name">
                        <component :is="view.icon" aria-hidden="true" />
                        <span>{{ view.name }}</span>
                    </Button>
                </div>
            </header>

            <div class="spaces" :data-layout="layout">
                <article
                    v-for="space in visibleSpaces"
                    :key="space.index"
                    class="space"
                    :style="{ '--tone': 'var(--' + samples[space.motif].tone + ')' }">

                    <SpaceCover
                        v-if="layout !== 'Folders'"
                        :key="`space-cover-${space.index}`"
                        class="cover"
                        :motif="space.motif" />

                    <Link
                        v-if="space.href"
                        :href="space.href"
                        class="open"
                        :aria-label="`Open ${space.name}`">
                        <span v-if="layout === 'Focus'">Open space</span>
                        <ArrowUpRight aria-hidden="true" />
                    </Link>
                    <Button
                        v-else-if="layout !== 'Focus'"
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        class="open"
                        :aria-label="`Preview ${space.name}`"
                        @click="focusSpace(space.index)">
                        <ArrowUpRight aria-hidden="true" />
                    </Button>

                    <div class="kind">
                        <span class="size-1.5 shrink-0 rounded-full bg-current"></span>
                        {{ space.type }}
                    </div>

                    <Popover :open="editingAvatar === space.index" @update:open="editingAvatar = $event ? space.index : null">
                        <PopoverTrigger as-child>
                            <Button
                                type="button"
                                variant="ghost"
                                variant-on-hover="ghost"
                                class="avatar group"
                                :aria-label="`Change icon for ${space.name}`">
                                <Avatar :key="space.image" class="size-full rounded-[inherit]">
                                    <AvatarImage v-if="space.image" :src="space.image" alt="" />
                                    <AvatarFallback class="bg-transparent text-current">
                                        <component :is="icons[space.icon]" class="size-[48%]!" aria-hidden="true" />
                                    </AvatarFallback>
                                </Avatar>
                                <span class="absolute inset-0 grid place-items-center rounded-[inherit] bg-black/75 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                                    <Camera aria-hidden="true" />
                                </span>
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" class="w-60">
                            <div class="grid grid-cols-4 gap-1">
                                <Button
                                    v-for="(icon, name) in icons"
                                    :key="name"
                                    type="button"
                                    :variant="!space.image && space.icon === name ? 'secondary' : 'ghost'"
                                    size="icon"
                                    class="w-full"
                                    :aria-label="name"
                                    @click="changeAvatar(space.index, name)">
                                    <component :is="icon" aria-hidden="true" />
                                </Button>
                            </div>
                            <Button as="label" variant="secondary" size="sm" class="relative w-full focus-within:ring-1">
                                <Upload aria-hidden="true" />
                                <span>Upload image</span>
                                <Input type="file" class="absolute inset-0 h-full cursor-pointer opacity-0" accept="image/*" aria-label="Upload image" @change="chooseImage(space.index, $event)" />
                            </Button>
                        </PopoverContent>
                    </Popover>

                    <!-- Space settings -->
                    <DropdownMenu>
                        <DropdownMenuTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-sm" class="settings" :aria-label="`Settings for ${space.name}`">
                                <Ellipsis aria-hidden="true" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" class="w-52 space-y-0.5">
                            <DropdownMenuLabel>Space type</DropdownMenuLabel>
                            <DropdownMenuItem v-for="type in types" :key="type" @select="space.type = type">
                                <Check :class="{ invisible: space.type !== type }" aria-hidden="true" />
                                <span>{{ type }}</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem @select="space.motif = (space.motif + 1) % samples.length">
                                <Palette aria-hidden="true" />
                                <span>Change theme</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem v-if="layout !== 'Focus'" @select="focusSpace(space.index)">
                                <Scan aria-hidden="true" />
                                <span>Focus on space</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <div class="copy">
                        <Editable
                            v-for="field in (['name', 'description'] as const)"
                            :key="field"
                            :model-value="space[field]"
                            :class="field"
                            :max-length="field === 'name' ? 100 : 200"
                            :placeholder="field === 'name' ? 'Space name' : 'Add a description'"
                            @update:model-value="space[field] = field === 'name' ? $event.trim() || space.name : $event.trim()">
                            <EditableArea>
                                <EditablePreview class="group" :aria-label="`Edit space ${field}`">
                                    <span class="line-clamp-2 min-w-0 break-words">{{ space[field] || 'Add a description' }}</span>
                                    <Pencil class="ml-2 size-3! shrink-0 opacity-0 transition-opacity group-hover:opacity-70" aria-hidden="true" />
                                </EditablePreview>
                                <EditableInput :aria-label="`Space ${field}`" />
                            </EditableArea>
                        </Editable>
                    </div>
                </article>
            </div>

            <div v-if="layout === 'Focus'" class="mt-6 flex gap-3 overflow-x-auto pb-2" role="group" aria-label="Select a space">
                <Button
                    v-for="space in spaces"
                    :key="space.index"
                    type="button"
                    variant="ghost"
                    variant-on-hover="ghost"
                    class="h-auto min-w-32 flex-1 flex-col items-start gap-2 rounded-xl p-1.5 text-xs opacity-60 hover:opacity-100 aria-pressed:border-foreground/35 aria-pressed:opacity-100"
                    :aria-pressed="selected === space.index"
                    :style="{ '--tone': 'var(--' + samples[space.motif].tone + ')' }"
                    @click="selected = space.index">
                    <SpaceCover :key="`space-cover-thumbnail-${space.index}`" class="thumbnail" :motif="space.motif" />
                    <span class="w-full truncate px-1 pb-1 text-left">{{ space.name }}</span>
                </Button>
            </div>

            <p class="mt-6 text-xs text-foreground-subtle">Preview · Click a name, description or avatar to edit. Changes stay on this page.</p>
        </div>
    </section>
</template>

<style scoped>
.spaces {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
    gap: 1.5rem;
}

.space,
.thumbnail {
    --ink: color-mix(in oklch, var(--tone) 60%, white);
    --shade: color-mix(in oklch, var(--tone) 37%, var(--background));
}

.space {
    --card: color-mix(in oklch, var(--foreground) 5%, var(--background));
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    align-items: start;
    min-width: 0;
    padding: 0 1.375rem 3.75rem;
    border-radius: 1.125rem;
    background: var(--card);
    box-shadow: 0 0 0 1px rgb(255 255 255 / 9%), 0 8px 24px rgb(0 0 0 / 12%);
    transition: box-shadow 180ms, transform 180ms;
}

.space:has(.open:hover),
.space:has(.open:focus-visible) {
    box-shadow: 0 0 0 1px var(--ink), 0 12px 32px rgb(0 0 0 / 20%);
    transform: translateY(-2px);
}

.cover {
    width: calc(100% + 2.75rem);
    margin-inline: -1.375rem;
    height: clamp(7rem, 9vw, 9rem);
    border-radius: 1.125rem 1.125rem 0 0;
}

.space .open {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: end;
    justify-content: end;
    width: 100%;
    height: 100%;
    padding: 1.375rem;
    border-radius: inherit;
    color: var(--foreground-subtle);
}

.open:hover {
    color: var(--foreground);
}

.space .settings {
    position: absolute;
    top: .875rem;
    right: .875rem;
    border-radius: 50%;
    background: rgb(0 0 0 / 35%);
    color: white;
}

.settings:hover {
    background: rgb(0 0 0 / 60%);
}

.space .avatar {
    position: relative;
    width: 3.5rem;
    height: 3.5rem;
    padding: 0;
    margin: -1.75rem 0 1rem;
    border-radius: 1rem;
    background: var(--shade);
    color: var(--ink);
    box-shadow: 0 0 0 4px var(--card), 0 5px 12px rgb(0 0 0 / 15%);
}

.kind {
    position: absolute;
    bottom: 1.25rem;
    display: flex;
    align-items: center;
    gap: .5rem;
    color: var(--ink);
    font-size: .75rem;
    font-weight: 500;
    pointer-events: none;
}

.copy {
    position: relative;
    width: 100%;
    min-width: 0;
}

.name {
    font-size: 1.25rem;
    line-height: 1.25;
    font-weight: 600;
    letter-spacing: -.025em;
}

.description {
    margin-top: .25rem;
    font-size: .875rem;
    line-height: 1.5;
    color: var(--foreground-muted);
}

.copy :deep([data-slot="editable-preview"]),
.copy :deep([data-slot="editable-input"]) {
    width: calc(100% + .75rem);
    height: auto;
    margin-inline: -.375rem;
    padding: .125rem .375rem;
    font: inherit;
    letter-spacing: inherit;
}

.copy :deep([hidden]) {
    display: none;
}

/* Folders */
.spaces[data-layout="Folders"] {
    gap: 3.75rem 1.75rem;
    padding-top: 2.5rem;
}

[data-layout="Folders"] .space {
    padding: 1.625rem 1.5rem 1.75rem;
    border-radius: 0 1rem 1rem 1rem;
    background: linear-gradient(165deg, var(--shade), color-mix(in oklch, var(--shade) 35%, var(--background)));
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 14%), 0 10px 22px rgb(0 0 0 / 18%);
}

[data-layout="Folders"] .kind {
    top: -2rem;
    bottom: auto;
    left: 0;
    height: 2rem;
    padding: .25rem 2.25rem 0 1.5rem;
    border-radius: .875rem 0 0;
    background: var(--shade);
    clip-path: polygon(0 0, calc(100% - 1.5rem) 0, 100% 100%, 0 100%);
}

[data-layout="Folders"] .space::before {
    content: "";
    position: absolute;
    right: 1rem;
    top: -.6rem;
    width: 32%;
    height: .6rem;
    border-radius: .5rem .5rem 0 0;
    background: color-mix(in oklch, var(--ink) 45%, var(--shade));
    box-shadow: 0 -.3rem 0 -.1rem var(--shade);
    transition: transform 180ms;
    transform-origin: bottom;
}

[data-layout="Folders"] .space:has(.open:hover)::before {
    transform: scaleY(1.6);
}

[data-layout="Folders"] .avatar {
    margin: 0 0 1.25rem;
    width: 3rem;
    height: 3rem;
    background: rgb(0 0 0 / 18%);
    box-shadow: none;
}

[data-layout="Folders"] .open {
    align-items: start;
    justify-content: end;
    padding: 1.375rem 3.75rem;
}

[data-layout="Folders"] .settings {
    background: transparent;
}

/* Focus */
.spaces[data-layout="Focus"] {
    display: block;
}

[data-layout="Focus"] .space {
    justify-content: center;
    min-height: clamp(23rem, 48vh, 34rem);
    padding: clamp(1.5rem, 5vw, 4.5rem);
    border-radius: 1.5rem;
    overflow: hidden;
    background: var(--shade);
}

[data-layout="Focus"] .cover {
    position: absolute;
    inset: 0 0 0 auto;
    width: 78%;
    height: 100%;
    margin: 0;
    mask-image: linear-gradient(to right, transparent, black 65%);
}

[data-layout="Focus"] .avatar {
    width: 4.75rem;
    height: 4.75rem;
    margin: 0 0 1.5rem;
    background: rgb(0 0 0 / 24%);
    box-shadow: none;
}

[data-layout="Focus"] .kind {
    position: relative;
    order: 1;
    bottom: auto;
    margin-bottom: .75rem;
    font-size: .875rem;
}

[data-layout="Focus"] .copy {
    order: 2;
    max-width: 32rem;
}

[data-layout="Focus"] .name {
    font-size: clamp(2rem, 4vw, 3.5rem);
    line-height: 1.1;
    letter-spacing: -.045em;
}

[data-layout="Focus"] .description {
    color: rgb(255 255 255 / 80%);
    font-size: 1rem;
}

[data-layout="Focus"] .open {
    align-items: end;
    gap: .625rem;
    color: white;
    font-size: .875rem;
    font-weight: 500;
    padding: 1.75rem;
}

.thumbnail {
    width: 100% !important;
    height: 5rem !important;
    border-radius: .5rem;
}

@media (max-width: 48rem) {
    [data-layout="Focus"] .space {
        padding-bottom: 5rem;
    }

    [data-layout="Focus"] .cover {
        width: 100%;
        opacity: .45;
    }
}

@media (prefers-reduced-motion: reduce) {
    .space, .space::before {
        transition: none;
    }
}
</style>
