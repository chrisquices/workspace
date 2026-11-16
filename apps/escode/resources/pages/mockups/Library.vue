<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, BookOpen, Plus, Search } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'workspace-packages/ui/dialog'
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from 'workspace-packages/ui/empty'
import MockPage from './MockPage.vue'
import { demo, type DemoLesson } from './demo-store'
import { services } from './session-demo'
defineOptions({ name: 'MockLibrary' })
const deleteOpen = ref(false)
function duplicate() {
  if (!selected.value) return
  demo.lessons.unshift({
    ...selected.value,
    id: `lesson-${Date.now()}`,
    title: selected.value.title + ' (copy)',
  })
  open.value = false
  demo.notice = 'Lesson duplicated in the preview.'
}
function deleteLesson() {
  demo.lessons = demo.lessons.filter((item) => item.id !== selected.value?.id)
  deleteOpen.value = false
  open.value = false
  demo.notice = 'Lesson removed from the library. Existing session briefs are preserved.'
}
const search = ref('')
const service = ref('all')
const selected = ref<DemoLesson | null>(null)
const open = computed({
  get: () => !!selected.value,
  set: (value: boolean) => {
    if (!value) selected.value = null
  },
})
const lessons = computed(() =>
  demo.lessons.filter(
    (lesson) =>
      (service.value === 'all' || lesson.service === service.value) &&
      lesson.title.toLowerCase().includes(search.value.toLowerCase()),
  ),
)
function clear() {
  search.value = ''
  service.value = 'all'
}
</script>
<template>
  <MockPage
    :title="demo.role === 'instructor' ? 'Lesson library' : 'Your resources'"
    description="Small lessons, useful starting points, and ideas worth revisiting."
  >
    <template #actions
      ><Button v-if="demo.role === 'instructor'" as-child
        ><RouterLink to="/mockups/library/new"><Plus />New lesson</RouterLink></Button
      ></template
    >
    <div class="flex flex-wrap gap-3">
      <div class="relative min-w-44 flex-1">
        <Search class="absolute left-3 top-3 z-10 size-4 text-muted-foreground" /><Input
          v-model="search"
          class="pl-9"
          aria-label="Search lessons"
          placeholder="Search your library…"
        />
      </div>
      <NativeSelect v-model="service" aria-label="Filter by environment"
        ><NativeSelectOption value="all">All environments</NativeSelectOption
        ><NativeSelectOption v-for="item in services" :key="item.id" :value="item.id">{{
          item.name
        }}</NativeSelectOption></NativeSelect
      >
    </div>
    <div v-if="lessons.length" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Card v-for="lesson in lessons" :key="lesson.id" class="gap-4 p-5"
        ><div class="flex items-center justify-between">
          <span
            class="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"
            ><BookOpen class="size-5" /></span
          ><Badge variant="secondary" size="sm">{{ lesson.service }}</Badge>
        </div>
        <button
          class="text-left text-base font-semibold hover:underline"
          @click="selected = lesson"
        >
          {{ lesson.title }}
        </button>
        <p class="flex-1 text-sm leading-relaxed text-muted-foreground">{{ lesson.description }}</p>
        <span class="text-xs text-muted-foreground">{{ lesson.level }} · Guided exercise</span>
        <div class="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="outline" size="sm" @click="selected = lesson">Read lesson</Button
          ><Button v-if="demo.role === 'instructor'" as-child variant="ghost" size="sm"
            ><RouterLink :to="`/mockups/library/${lesson.id}/edit`">Edit<ArrowRight /></RouterLink
          ></Button></div
      ></Card>
    </div>
    <Empty v-else class="border border-dashed border-border"
      ><BookOpen class="size-8 text-muted-foreground" /><EmptyHeader
        ><EmptyTitle>No matching lessons</EmptyTitle
        ><EmptyDescription>Try a different search or environment.</EmptyDescription></EmptyHeader
      ><Button variant="outline" @click="clear">Clear filters</Button></Empty
    >
    <Dialog v-model:open="open"
      ><DialogContent class="sm:max-w-2xl"
        ><DialogHeader
          ><DialogTitle>{{ selected?.title }}</DialogTitle
          ><DialogDescription>{{ selected?.description }}</DialogDescription></DialogHeader
        >
        <p class="whitespace-pre-wrap text-sm leading-7">{{ selected?.instructions }}</p>
        <Button v-if="demo.role === 'instructor' && selected" as-child
          ><RouterLink
            :to="{
              path: '/mockups/session/create',
              query: {
                topic: selected.title,
                services: selected.service,
                instructions: selected.instructions,
              },
            }"
            >Use in a new session<ArrowRight /></RouterLink
        ></Button>
        <div v-if="demo.role === 'instructor'" class="flex flex-wrap gap-2">
          <Button variant="outline" @click="duplicate">Duplicate lesson</Button
          ><Button variant="ghost" class="text-destructive" @click="deleteOpen = true"
            >Delete lesson</Button
          >
        </div>
        <p v-else class="text-xs text-muted-foreground">
          Keep this exercise nearby during your next session.
        </p></DialogContent
      ></Dialog
    >
    <Dialog v-model:open="deleteOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Delete {{ selected?.title }}?</DialogTitle
          ><DialogDescription
            >Existing sessions keep their copied brief. This removes the lesson from the preview
            library.</DialogDescription
          ></DialogHeader
        >
        <div class="flex justify-end gap-2">
          <Button variant="outline" @click="deleteOpen = false">Cancel</Button
          ><Button variant="destructive" @click="deleteLesson">Delete lesson</Button>
        </div></DialogContent
      ></Dialog
    >
  </MockPage>
</template>
