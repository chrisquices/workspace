<script setup lang="ts">
import 'vue-sonner/style.css';
import {Link, usePage} from '@inertiajs/vue3';
import {
  CalendarDays,
  Folder,
  FolderCode,
  FolderLock,
  Heart,
  Image,
  Images,
  MapPin,
  Music,
  Plane,
  Sparkles,
  Users,
  Video,
  WandSparkles,
} from '@lucide/vue';
import {Toaster} from 'vue-sonner';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
} from '@workspace/ui/sidebar';
import {Tree} from '@workspace/ui/tree';
import {PreviewProvider} from '@/components/Preview';
import {home} from '@/routes';
import {index as aiStudio} from '@/routes/ai-studio';
import {index as library} from '@/routes/library';
import {index as studio} from '@/routes/studio';
import {Button} from "../../../../../packages/ui/src/components/button";

const page = usePage();

function isActive(href: string): boolean {
  const pathname = page.url.split(/[?#]/)[0];

  return pathname === href || pathname.startsWith(`${href}/`);
}

const sidebarSections = [
  {
    id: 'general',
    label: 'General',
    items: [
      {id: 'library', label: 'Library', icon: Images, href: library.url(), count: 0},
      {id: 'studio', label: 'Studio', icon: WandSparkles, href: studio.url()},
      {id: 'ai-studio', label: 'AI Studio', icon: Sparkles, href: aiStudio.url()},
    ],
  },
  // {
  //   id: 'workflows',
  //   label: 'Workflows',
  //   items: [
  //     {id: 'persona', label: 'Persona', icon: Images, count: 0},
  //   ],
  // },
  // {
  //   id: 'pinned',
  //   label: 'Pinned',
  //   items: [
  //     {id: 'favorites', label: 'Favorites', icon: Heart, count: 0},
  //     {id: 'collection-2026', label: 'Collection 2026', icon: CalendarDays, count: 0},
  //   ],
  // },
  // {
  //   id: 'albums',
  //   label: 'Albums',
  //   items: [
  //     {
  //       id: 'personal',
  //       label: 'Personal',
  //       icon: Folder,
  //       count: 0,
  //       defaultOpen: true,
  //       children: [
  //         {id: 'travel', label: 'Travel', icon: Plane, count: 0},
  //         {id: 'family', label: 'Family', icon: Users, count: 0},
  //         {id: 'trip-kongo-2025', label: 'Trip Kongo 2025', icon: MapPin, count: 0},
  //       ],
  //     },
  //     {
  //       id: 'private',
  //       label: 'Private',
  //       icon: FolderLock,
  //       count: 0,
  //       defaultOpen: true,
  //       children: [
  //         {id: 'instagram', label: 'Instagram', icon: Image, count: 0},
  //         {id: 'project-neo', label: 'Project Neo', icon: FolderCode, count: 0},
  //       ],
  //     },
  //   ],
  // },
];
</script>

<template>
  <PreviewProvider>
    <SidebarProvider class="relative h-svh min-h-0 overflow-hidden ambient-background">

        <!-- Sidebar -->
        <Sidebar class="pb-2">
          <SidebarHeader class="p-4 pb-0">

            <!-- Brand Link -->
            <Link
              :href="home()"
              class="group flex w-fit items-center gap-4 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label="Esbelle home"
            >
              <span
                class="grid size-8 shrink-0 place-items-center rounded-md border border-primary/20 bg-primary/10 text-primary shadow-raised transition-colors group-hover:bg-primary/15">
                <Sparkles class="size-4"/>
              </span>
            </Link>
          </SidebarHeader>

          <!-- Sidebar Sections -->
          <SidebarContent>
            <SidebarGroup v-for="section in sidebarSections" :key="section.id">
              <SidebarGroupLabel :id="section.id" as="h2">
                {{ section.label }}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <Tree v-if="section.id === 'albums'" :data="section.items" :aria-labelledby="section.id"/>
                <SidebarMenu v-else :aria-labelledby="section.id">
                  <SidebarMenuItem v-for="item in section.items" :key="item.id">
                    <SidebarMenuButton as-child :is-active="isActive(item.href)" :class="{ 'pr-10': item.count !== undefined }">
                      <Link :href="item.href" :aria-current="isActive(item.href) ? 'page' : undefined">
                        <component :is="item.icon" aria-hidden="true"/>
                        <span>{{ item.label }}</span>
                      </Link>
                    </SidebarMenuButton>
                    <SidebarMenuBadge v-if="item.count !== undefined">{{ item.count }}</SidebarMenuBadge>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

    <!--      &lt;!&ndash; Sidebar Footer &ndash;&gt;-->
    <!--      <SidebarFooter>-->
    <!--        <SidebarMenu>-->
    <!--          <SidebarMenuItem>-->
    <!--            <SidebarMenuButton type="button" class="pr-10">-->
    <!--              <Images aria-hidden="true"/>-->
    <!--              <span>Studio</span>-->
    <!--            </SidebarMenuButton>-->
    <!--            <SidebarMenuBadge>0</SidebarMenuBadge>-->
    <!--          </SidebarMenuItem>-->
    <!--        </SidebarMenu>-->
    <!--      </SidebarFooter>-->

          <SidebarRail/>
        </Sidebar>

        <!-- Application Shell -->
        <SidebarInset class="min-h-0 min-w-0 bg-transparent">

          <!-- Page Content -->
          <div v-if="page.component === 'studio/Index'" class="relative min-h-0 flex-1 overflow-hidden">
            <slot/>
          </div>
          <div v-else class="relative min-h-0 flex-1 overflow-y-auto p-2  ">
            <div class="relative mx-auto flex min-h-full w-full flex-col px-4 pt-4 pb-2 sm:px-8 sm:pt-6">
              <slot/>
            </div>
          </div>

          <Toaster/>
        </SidebarInset>
    </SidebarProvider>
  </PreviewProvider>
</template>
