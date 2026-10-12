<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CalendarDays, Plus, Search } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Input } from 'workspace-packages/ui/input'
import { Tabs, TabsList, TabsTrigger } from 'workspace-packages/ui/tabs'
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from 'workspace-packages/ui/empty'
import MockPage from './MockPage.vue'
import MockSessionCard from './MockSessionCard.vue'
import { demo } from './demo-store'
defineOptions({ name: 'MockSessions' })
const filter = ref('All')
const search = ref('')
const filters = computed(() =>
  demo.role === 'instructor'
    ? ['All', 'Live', 'Upcoming', 'Draft', 'Completed', 'Archived']
    : ['All', 'Live', 'Upcoming', 'Completed'],
)
const sessions = computed(() =>
  demo.sessions.filter(
    (session) =>
      (demo.role === 'instructor' || !['Draft', 'Archived'].includes(session.status)) &&
      (filter.value === 'All' || session.status === filter.value) &&
      session.name.toLowerCase().includes(search.value.toLowerCase()),
  ),
)
function clear() {
  search.value = ''
  filter.value = 'All'
}
</script>
<template>
  <MockPage
    title="Sessions"
    :description="
      demo.role === 'instructor'
        ? 'Your live rooms, next ideas, and completed lessons.'
        : 'Join your next session or revisit what you have learned.'
    "
  >
    <template #actions
      ><Button v-if="demo.role === 'instructor'" as-child
        ><RouterLink to="/mockups/session/create"><Plus />New session</RouterLink></Button
      ><Button v-else as-child variant="outline"
        ><RouterLink to="/mockups/join">Join with a code</RouterLink></Button
      ></template
    >
    <div class="flex flex-wrap items-center gap-3">
      <Tabs v-model="filter" class="max-w-full overflow-x-auto"
        ><TabsList aria-label="Filter sessions"
          ><TabsTrigger v-for="item in filters" :key="item" :value="item">{{
            item
          }}</TabsTrigger></TabsList
        ></Tabs
      >
      <div class="relative ml-auto w-full sm:w-60">
        <Search class="absolute left-3 top-3 z-10 size-4 text-muted-foreground" /><Input
          v-model="search"
          class="pl-9"
          aria-label="Search sessions"
          placeholder="Find a session…"
        />
      </div>
    </div>
    <div v-if="sessions.length" class="space-y-3">
      <MockSessionCard v-for="session in sessions" :key="session.id" :session="session" />
    </div>
    <Empty v-else class="border border-dashed border-border"
      ><CalendarDays class="size-8 text-muted-foreground" /><EmptyHeader
        ><EmptyTitle>No sessions here yet</EmptyTitle
        ><EmptyDescription
          >Try another filter, or start with a new topic.</EmptyDescription
        ></EmptyHeader
      ><Button variant="outline" @click="clear">Clear filters</Button></Empty
    >
  </MockPage>
</template>
