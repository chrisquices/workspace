<script setup lang="ts">
import { Bell, CreditCard, FileText, Folder, Home, LifeBuoy, MoreHorizontal, Plus, Search, Settings, Users } from '@lucide/vue'
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInput, SidebarMenu, SidebarMenuAction, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarSeparator } from 'workspace-packages/ui/sidebar'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'

const mainItems = [
  { label: 'Home', icon: Home, active: true },
  { label: 'Projects', icon: Folder, badge: '12' },
  { label: 'Documents', icon: FileText },
  { label: 'Team', icon: Users },
]

const bottomItems = [
  { label: 'Notifications', icon: Bell, badge: '3' },
  { label: 'Billing', icon: CreditCard },
  { label: 'Settings', icon: Settings },
  { label: 'Support', icon: LifeBuoy },
]
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Sidebar</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Navigation shell with grouped menus, badges, actions, nested items, and footer controls.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-full overflow-hidden rounded-lg border border-border bg-surface">
          <div class="flex min-h-[36rem]">
            <Sidebar collapsible="none" class="border-r border-sidebar-border bg-sidebar">
              <SidebarHeader>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton>
                      <Home />
                      <span>Strata</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
                <SidebarInput placeholder="Search" />
              </SidebarHeader>

              <SidebarContent>

                <!-- Workspace -->
                <SidebarGroup>
                  <SidebarGroupLabel>
                    Workspace
                  </SidebarGroupLabel>

                  <SidebarGroupAction>
                    <Plus />
                  </SidebarGroupAction>

                  <SidebarGroupContent>
                    <SidebarMenu>
                      <SidebarMenuItem v-for="item in mainItems" :key="item.label">
                        <SidebarMenuButton :is-active="item.active">
                          <component :is="item.icon" />
                          <span>{{ item.label }}</span>
                        </SidebarMenuButton>

                        <SidebarMenuBadge v-if="item.badge">{{ item.badge }}</SidebarMenuBadge>

                        <SidebarMenuAction v-if="item.label === 'Projects'" show-on-hover>
                          <MoreHorizontal />
                        </SidebarMenuAction>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>

                <SidebarSeparator />

                <!-- Projects -->
                <SidebarGroup>
                  <SidebarGroupLabel>
                    Projects
                  </SidebarGroupLabel>

                  <SidebarGroupContent>
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <SidebarMenuButton is-active>
                          <Folder />
                          <span>Website Redesign</span>
                        </SidebarMenuButton>

                        <SidebarMenuSub>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton is-active>
                              <span>Overview</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>

                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton>
                              <span>Roadmap</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>

                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton>
                              <span>Assets</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        </SidebarMenuSub>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>

              <SidebarFooter>
                <SidebarMenu>
                  <SidebarMenuItem v-for="item in bottomItems" :key="item.label">
                    <SidebarMenuButton>
                      <component :is="item.icon" />
                      <span>{{ item.label }}</span>
                    </SidebarMenuButton>

                    <SidebarMenuBadge v-if="item.badge">{{ item.badge }}</SidebarMenuBadge>
                  </SidebarMenuItem>
                </SidebarMenu>
                <SidebarSeparator />
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton>
                      <Users />
                      <span>Christopher</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarFooter>
            </Sidebar>

            <div class="flex min-w-0 flex-1 flex-col bg-background">
              <div class="flex-1" />
            </div>
          </div>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Sizes -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Menu button sizes</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-full overflow-hidden rounded-lg border border-border bg-surface">
          <Sidebar collapsible="none">
            <SidebarContent>

              <!-- Sizes -->
              <SidebarGroup>
                <SidebarGroupLabel>
                  Sizes
                </SidebarGroupLabel>

                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton size="sm">
                        <Search />
                        <span>Small</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>

                    <SidebarMenuItem>
                      <SidebarMenuButton size="default" is-active>
                        <Folder />
                        <span>Default</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>

                    <SidebarMenuItem>
                      <SidebarMenuButton size="lg" variant="outline">
                        <Settings />
                        <span>Large outline</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
