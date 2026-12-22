<script setup lang="ts">
import { Button } from "@/components/primitives/button";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "@/components/primitives/sidebar";
import { spaceIcon } from "@/pages/Spaces/space-settings";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/primitives/avatar";
import { Plus } from "@lucide/vue";
import { files } from "@/lib/file-actions";
import type { FolderEntry } from "@/types/bridge";

// import { useTemplateRef } from "vue";
// import { icons, Lens, Plus } from "@lucide/vue";
// import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
// import { Toast } from "workspace-packages/ui/toast";
import { PreviewProvider, providePreview } from "@/components/blocks/preview";
// import DialogNewSpace from "../pages/Spaces/partials/DialogNewSpace.vue";

defineProps<{ home: boolean; spaces: FolderEntry[]; activeSpace?: string; busy: boolean }>();
const emit = defineEmits<{ home: []; browse: [path: string[]] }>();

// const dialogNewSpace = useTemplateRef<InstanceType<typeof DialogNewSpace>>("dialogNewSpace");
providePreview();
</script>

<template>
    <!--
    <Toast position="top-center" />
    -->
    <PreviewProvider />
    <SidebarProvider class="relative isolate flex h-dvh flex-col overflow-hidden bg-navigation solid-surface noise-texture">
        <Sidebar size="icon" class="h-topbar-height flex pl-20 pr-4 flex-row w-full bg-transparent solid-surface-none noise-texture-none" collapsible="none" role="navigation" aria-label="Main navigation">
            <SidebarContent class="justify-center">
                <SidebarMenu class="gap-0 flex-row">
                    <SidebarMenuItem>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="default"
                            class="brightness-50 duration-150 ease-in-out hover:brightness-100 aria-[current=page]:brightness-100 motion-reduce:transition-none"
                            :aria-current="home ? 'page' : undefined" @click="emit('home')">
                            <span>Home</span>
                        </Button>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="default"
                            class="brightness-50 duration-150 ease-in-out hover:brightness-100 aria-[current=page]:brightness-100 motion-reduce:transition-none"
                            :aria-current="!home ? 'page' : undefined" :disabled="busy" @click="emit('browse', [])">
                            <span>Spaces</span>
                        </Button>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarContent>
        </Sidebar>

        <div class="flex min-h-0 min-w-0 flex-1">
            <Sidebar size="icon" class="h-auto bg-transparent solid-surface-none noise-texture-none" collapsible="none" role="navigation" aria-label="Spaces">
                <SidebarContent>
                    <SidebarMenu class="items-center gap-4 pb-4 pt-2.5">
                        <!--
                        <SidebarMenuItem v-for="entry in navigation.page.props.spaces" :key="entry.uid">
                            <SidebarMenuButton as-child size="icon" :tooltip="entry.name" :is-active="navigation.page.props.selectedSpace?.uid === entry.uid">
                                <Link :href="space(`sp-${entry.uid}`)" preserve-state view-transition prefetch cache-tags="space" :aria-label="entry.name" :aria-current="navigation.page.props.selectedSpace?.uid === entry.uid ? 'true' : undefined">
                                    <Avatar :key="entry.profileImageUrl ?? 'icon'" class="size-full rounded-md">
                                        <AvatarImage v-if="entry.profileImageUrl" :src="entry.profileImageUrl" alt="" />
                                        <AvatarFallback class="border-0 bg-transparent text-inherit">
                                            <component :is="icons[entry.icon as keyof typeof icons] ?? Lens" aria-hidden="true" />
                                        </AvatarFallback>
                                    </Avatar>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                        -->
                        <SidebarMenuItem v-for="space in spaces" :key="space.name">
                            <SidebarMenuButton type="button" size="icon" :tooltip="space.name" :aria-label="space.name"
                                :is-active="!home && activeSpace === space.name" :aria-current="!home && activeSpace === space.name ? 'location' : undefined"
                                :disabled="busy" @click="emit('browse', [space.name])">
                                <Avatar :key="space.profileImageUrl ?? 'icon'" class="size-full rounded-md">
                                    <AvatarImage v-if="space.profileImageUrl" :src="space.profileImageUrl" alt="" />
                                    <AvatarFallback class="border-0 bg-transparent text-inherit">
                                        <component :is="spaceIcon(space.icon)" aria-hidden="true" />
                                    </AvatarFallback>
                                </Avatar>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                            <SidebarMenuButton type="button" size="icon" tooltip="New Space" aria-label="New Space" :disabled="files.processing" @click="files.create('')">
                                <Plus aria-hidden="true" />
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                        <!--
                        <SidebarMenuItem>
                            <SidebarMenuButton type="button" size="icon" tooltip="New Space" aria-label="New Space" @click="dialogNewSpace?.show()">
                                <Plus aria-hidden="true" />
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                        -->
                    </SidebarMenu>
                </SidebarContent>
            </Sidebar>

            <main class="bg-background solid-surface noise-texture relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-tl-2xl border border-border shadow-[-1px_-1px_2px_0] shadow-foreground/5 before:absolute! after:absolute!">
                <slot />
            </main>
        </div>
    </SidebarProvider>
    <!--
    <DialogNewSpace ref="dialogNewSpace" key="dialog-new-space" />
    -->
</template>
