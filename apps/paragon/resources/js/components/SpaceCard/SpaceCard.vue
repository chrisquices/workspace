<script setup lang="ts">
import { Link, type InertiaLinkProps } from "@inertiajs/vue3";
import { ArrowUpRight, AudioLines, Boxes, Camera, Database, Ellipsis, Files, Film, Folder, Frame, Images, LibraryBig, Music, Palette, Pencil, Upload, type LucideIcon } from "@lucide/vue";
import { useObjectUrl } from "@vueuse/core";
import { computed, ref, shallowRef } from "vue";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Badge } from "workspace-packages/ui/badge";
import { Button } from "workspace-packages/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import { Input } from "workspace-packages/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "workspace-packages/ui/popover";

const props = defineProps<{
    name: string
    description?: string
    type: string
    icon: LucideIcon
    image?: string
    banner?: string
    color: string
    href: NonNullable<InertiaLinkProps["href"]>
}>();

// region --- Space details -------------------------------------------------------------------------------------------
const types = ["Multimedia", "File type specific", "Database"];
const colors = ["green", "purple", "blue", "orange", "yellow", "red"];
const name = ref(props.name);
const description = ref(props.description ?? "");
const type = ref(props.type);
const color = ref(props.color);
const tone = computed(() => colors.includes(color.value) ? `var(--${color.value})` : color.value);

function changeTheme(): void {
    color.value = colors[(colors.indexOf(color.value) + 1) % colors.length];
}
// endregion

// region --- Avatar editing -----------------------------------------------------------------------------------------
const icons = { Images, Film, Database, AudioLines, Files, Frame, Camera, Boxes, LibraryBig, Folder, Music, Palette };
const avatarOpen = ref(false);
const selectedIcon = shallowRef<LucideIcon>();
const upload = shallowRef<File>();
const preview = useObjectUrl(upload);
const image = computed(() => preview.value ?? (selectedIcon.value ? undefined : props.image));

function chooseIcon(icon: LucideIcon): void {
    selectedIcon.value = icon;
    upload.value = undefined;
    avatarOpen.value = false;
}

function chooseImage(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file?.type.startsWith("image/")) return;

    upload.value = file;
    avatarOpen.value = false;
}
// endregion
</script>

<template>
    <Card
        class="space-card h-full gap-0 overflow-hidden rounded-[1.125rem] border-foreground/10 bg-background p-0 transition-colors hover:border-foreground/25"
        :style="{ '--tone': tone }">
        <CardHeader class="etched-surface pointer-events-none z-10 h-[clamp(7rem,9vw,9rem)] shrink-0 bg-(--shade) p-0 text-(--ink)">
            <img v-if="props.banner" :src="props.banner" alt="" class="absolute inset-0 size-full object-cover">

            <CardAction class="pointer-events-auto absolute top-3.5 right-3.5">
                <!-- Space settings -->
                <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            class="rounded-full bg-black/35 text-white hover:bg-black/60"
                            :aria-label="`Settings for ${name}`">
                            <Ellipsis aria-hidden="true" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" class="w-52">
                        <DropdownMenuLabel>Space type</DropdownMenuLabel>
                        <DropdownMenuRadioGroup v-model="type">
                            <DropdownMenuRadioItem v-for="option in types" :key="option" :value="option">
                                {{ option }}
                            </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem @select="changeTheme">
                            <Palette aria-hidden="true" />
                            <span>Change theme</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </CardAction>
        </CardHeader>

        <CardContent class="pointer-events-none relative z-10 -mt-7 gap-0 px-[1.375rem] [&>*]:pointer-events-auto">
            <Popover v-model:open="avatarOpen">
                <PopoverTrigger as-child>
                    <Button
                        type="button"
                        variant="ghost"
                        variant-on-hover="ghost"
                        class="group relative mb-4 size-14 rounded-2xl bg-(--shade) p-0 text-(--ink) ring-4 ring-background hover:bg-(--shade)"
                        :aria-label="`Change icon for ${name}`">
                        <Avatar :key="image" class="size-full rounded-[inherit]">
                            <AvatarImage v-if="image" :src="image" alt="" />
                            <AvatarFallback class="bg-transparent text-current">
                                <component :is="selectedIcon ?? props.icon" class="size-[48%]!" aria-hidden="true" />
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
                            v-for="(icon, label) in icons"
                            :key="label"
                            type="button"
                            :variant="!image && (selectedIcon ?? props.icon) === icon ? 'secondary' : 'ghost'"
                            size="icon"
                            class="w-full"
                            :aria-label="label"
                            @click="chooseIcon(icon)">
                            <component :is="icon" aria-hidden="true" />
                        </Button>
                    </div>
                    <Button as="label" variant="secondary" size="sm" class="relative w-full focus-within:ring-1">
                        <Upload aria-hidden="true" />
                        <span>Upload image</span>
                        <Input type="file" class="absolute inset-0 h-full cursor-pointer opacity-0" accept="image/*" aria-label="Upload image" @change="chooseImage" />
                    </Button>
                </PopoverContent>
            </Popover>

            <CardTitle class="min-w-0 text-xl leading-tight font-semibold tracking-tight">
                <Editable as="span" class="w-full" :model-value="name" :max-length="100" @update:model-value="name = $event.trim() || name">
                    <EditableArea as="span">
                        <EditablePreview class="group" aria-label="Edit space name">
                            <span class="line-clamp-2 min-w-0 wrap-anywhere">{{ name }}</span>
                            <Pencil class="ml-2 size-3! shrink-0 opacity-0 group-hover:opacity-70" aria-hidden="true" />
                        </EditablePreview>
                        <EditableInput aria-label="Space name" />
                    </EditableArea>
                </Editable>
            </CardTitle>

            <CardDescription class="mt-1 min-w-0">
                <Editable as="span" :model-value="description" :max-length="200" placeholder="Add a description" @update:model-value="description = $event.trim()">
                    <EditableArea as="span">
                        <EditablePreview class="group" aria-label="Edit space description">
                            <span class="line-clamp-2 min-w-0 wrap-anywhere">{{ description || 'Add a description' }}</span>
                            <Pencil class="ml-2 size-3! shrink-0 opacity-0 group-hover:opacity-70" aria-hidden="true" />
                        </EditablePreview>
                        <EditableInput aria-label="Space description" />
                    </EditableArea>
                </Editable>
            </CardDescription>
        </CardContent>

        <CardFooter class="mt-auto justify-between px-[1.375rem] pt-6 pb-5">
            <Badge as="span" variant="ghost" class="gap-2 p-0 text-(--ink)">
                <span class="size-1.5 rounded-full bg-current"></span>
                <span>{{ type }}</span>
            </Badge>

            <!-- Open space -->
            <Button
                :as="Link"
                :href="props.href"
                variant="ghost"
                variant-on-hover="ghost"
                size="icon-sm"
                class="absolute inset-0 size-full items-end justify-end rounded-[inherit] p-[1.375rem] text-foreground-subtle active:scale-100"
                :aria-label="`Open ${name}`">
                <ArrowUpRight aria-hidden="true" />
            </Button>
        </CardFooter>
    </Card>
</template>

<style scoped>
.space-card {
    --ink: color-mix(in oklch, var(--tone) 60%, white);
    --shade: color-mix(in oklch, var(--tone) 37%, var(--background));
}

.space-card :deep([data-slot="editable-preview"]),
.space-card :deep([data-slot="editable-input"]) {
    width: calc(100% + .75rem);
    height: auto;
    margin-inline: -.375rem;
    padding: .125rem .375rem;
    font: inherit;
    letter-spacing: inherit;
}

.space-card :deep([hidden]) {
    display: none;
}
</style>
