<script setup lang="ts">
import { Link, usePage } from "@inertiajs/vue3";
import { reactive, useTemplateRef } from "vue";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Button } from "workspace-packages/ui/button";
import { House, icons, Lens, LogOut, Plus } from "@lucide/vue";
import { Toast } from "workspace-packages/ui/toast";
import { Sidebar, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "workspace-packages/ui/sidebar";
import { PreviewProvider, providePreview } from "@/components/Preview";
import DialogNewSpace from "@/pages/Spaces/partials/DialogNewSpace.vue";
import { destroy as logout } from "@/routes/logout";
import { index as dashboard } from "@/routes/dashboard";
import { index as spaces, show as space } from "@/routes/spaces";
import type { Space } from "@/types/space";

// region --- Space Navigation -----------------------------------------------------------------------------------------
const navigation = reactive({
    page: usePage<{ selectedSpace?: Space }>(),
});
const dialogNewSpace = useTemplateRef<InstanceType<typeof DialogNewSpace>>("dialogNewSpace");

// endregion

// region --- Preview ----------------------------------------------------------------------------------------------
providePreview();
// endregion

</script>

<template>
    <Toast position="top-center" />
    <PreviewProvider />
    <SidebarProvider class="relative isolate flex-col flex overflow-hidden bg-background solid-surface noise-texture" :class="{ 'h-dvh': navigation.page.component.startsWith('Spaces/') }">

        <!-- Topbar -->
        <Sidebar size="icon" class="h-topbar-height flex pl-20 pr-4 flex-row w-full bg-transparent solid-surface-none noise-texture-none" collapsible="none" role="navigation" aria-label="Main navigation">
            <SidebarContent class="justify-center">
                <SidebarMenu class="gap-0 flex-row">
                    <SidebarMenuItem>
                        <Button
                            :as="Link"
                            :href="dashboard()"
                            prefetch
                            variant="ghost"
                            variant-on-hover="ghost"
                            size="sm"
                            class="brightness-50 duration-150 ease-in-out hover:brightness-100 aria-[current=page]:brightness-100 motion-reduce:transition-none"
                            :aria-current="navigation.page.component === 'Dashboard/Index' ? 'page' : undefined">
                            <House aria-hidden="true" />
                            <span>Home</span>
                        </Button>
                    </SidebarMenuItem>

                    <SidebarMenuItem>
                        <Button
                            :as="Link"
                            :href="spaces()"
                            prefetch
                            variant="ghost"
                            variant-on-hover="ghost"
                            size="sm"
                            class="brightness-50 duration-150 ease-in-out hover:brightness-100 aria-[current=page]:brightness-100 motion-reduce:transition-none"
                            :aria-current="navigation.page.component.startsWith('Spaces/') ? 'page' : undefined">
                            <Lens aria-hidden="true" />
                            <span>Spaces</span>
                        </Button>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarContent>

            <SidebarFooter class="justify-center px-0">

                <!-- Log Out -->
                <Button
                    :as="Link"
                    type="button"
                    :href="logout()"
                    variant="ghost"
                    variant-on-hover="ghost"
                    size="icon-sm"
                    class="brightness-50 duration-150 ease-in-out hover:brightness-100 motion-reduce:transition-none"
                    aria-label="Log Out">
                    <LogOut aria-hidden="true" />
                </Button>
            </SidebarFooter>
        </Sidebar>

        <div class="flex min-h-0 min-w-0 flex-1">
            <!-- Global sidebar -->
            <Sidebar size="icon" class="h-auto bg-transparent solid-surface-none noise-texture-none" collapsible="none" role="navigation" aria-label="Spaces">
                <SidebarContent>
                    <SidebarMenu class="items-center gap-4 pb-4 pt-2.5">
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

                        <SidebarMenuItem>
                            <SidebarMenuButton type="button" size="icon" tooltip="New Space" aria-label="New Space" @click="dialogNewSpace?.show()">
                                <Plus aria-hidden="true" />
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarContent>
            </Sidebar>

          <main class="ambient-background relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-tl-2xl border border-border shadow-[-1px_-1px_2px_0] shadow-foreground/5 before:absolute! after:absolute!">
            <slot />
          </main>
        </div>
    </SidebarProvider>

    <DialogNewSpace ref="dialogNewSpace" key="dialog-new-space" />
</template>

<style></style>
