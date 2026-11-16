<script setup lang="ts">
import type { Component } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from 'workspace-packages/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from 'workspace-packages/ui/tooltip'
type NavigationItem = { label: string; to: string; icon: Component; exact?: boolean }
defineProps<{
  side: 'left' | 'right'
  label: string
  items: NavigationItem[]
}>()
const route = useRoute()
function active(item: NavigationItem) {
  return route.path === item.to || (!item.exact && route.path.startsWith(item.to + '/'))
}
</script>
<template>
  <Sidebar :side="side" size="icon" collapsible="none" class="shrink-0">
    <SidebarContent>
      <nav :aria-label="label">
        <SidebarMenu>
          <SidebarMenuItem v-for="item in items" :key="item.to">
            <Tooltip
              ><TooltipTrigger as-child
                ><SidebarMenuButton as-child size="icon" :is-active="active(item)"
                  ><RouterLink
                    :to="item.to"
                    :aria-label="item.label"
                    :aria-current="active(item) ? 'page' : undefined"
                    ><component :is="item.icon" /><span class="sr-only">{{
                      item.label
                    }}</span></RouterLink
                  ></SidebarMenuButton
                ></TooltipTrigger
              ><TooltipContent :side="side === 'left' ? 'right' : 'left'">{{
                item.label
              }}</TooltipContent></Tooltip
            >
          </SidebarMenuItem>
        </SidebarMenu>
      </nav>
    </SidebarContent>
  </Sidebar>
</template>
