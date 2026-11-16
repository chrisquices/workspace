<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Bell, CheckCheck } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Tabs, TabsList, TabsTrigger } from 'workspace-packages/ui/tabs'
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from 'workspace-packages/ui/empty'
import MockPage from './MockPage.vue'
import { demo } from './demo-store'
defineOptions({ name: 'MockNotifications' })
const filter = ref('all')
const items = computed(() =>
  demo.notifications.filter((item) => filter.value === 'all' || !item.read),
)
function readAll() {
  demo.notifications.forEach((item) => {
    item.read = true
  })
}
</script>
<template>
  <MockPage
    title="Notifications"
    description="The things that need your attention, all in one place."
    ><template #actions
      ><Button variant="outline" @click="readAll"><CheckCheck />Mark all as read</Button></template
    ><Tabs v-model="filter"
      ><TabsList aria-label="Notification filter"
        ><TabsTrigger value="all">All</TabsTrigger
        ><TabsTrigger value="unread">Unread</TabsTrigger></TabsList
      ></Tabs
    >
    <div v-if="items.length" class="space-y-3">
      <Card
        v-for="item in items"
        :key="item.id"
        class="flex-row items-start gap-4 p-5"
        :class="!item.read ? 'border-primary/30' : ''"
        ><span
          class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
          ><Bell class="size-4"
        /></span>
        <div class="flex-1 space-y-2">
          <div class="flex items-center gap-2">
            <RouterLink
              :to="item.to"
              class="text-sm font-semibold hover:underline"
              @click="item.read = true"
              >{{ item.title }}</RouterLink
            ><span v-if="!item.read" class="size-1.5 rounded-full bg-primary" aria-label="Unread" />
          </div>
          <p class="text-sm text-muted-foreground">{{ item.body }}</p>
          <p class="text-xs text-muted-foreground">{{ item.time }}</p>
        </div>
        <Button v-if="!item.read" variant="ghost" size="sm" @click="item.read = true"
          >Mark read</Button
        ></Card
      >
    </div>
    <Empty v-else class="border border-dashed border-border"
      ><CheckCheck class="size-8 text-primary" /><EmptyHeader
        ><EmptyTitle>You’re all caught up.</EmptyTitle
        ><EmptyDescription>No unread notifications. Enjoy the quiet.</EmptyDescription></EmptyHeader
      ><Button variant="outline" @click="filter = 'all'">View all notifications</Button></Empty
    ></MockPage
  >
</template>
