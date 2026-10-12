<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Save } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Textarea } from 'workspace-packages/ui/textarea'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import MockPage from './MockPage.vue'
import UnsavedChanges from './UnsavedChanges.vue'
import { demo } from './demo-store'
import { services } from './session-demo'
const route = useRoute()
const router = useRouter()
const existing = computed(() => demo.lessons.find((lesson) => lesson.id === route.params.id))
const title = ref(existing.value?.title ?? '')
const description = ref(existing.value?.description ?? '')
const instructions = ref(existing.value?.instructions ?? '')
const service = ref(existing.value?.service ?? 'vue')
const level = ref(existing.value?.level ?? 'Beginner')
const error = ref('')
const saved = ref(false)
const snapshot = () =>
  JSON.stringify([title.value, description.value, instructions.value, service.value, level.value])
const initial = snapshot()
const dirty = computed(() => !saved.value && snapshot() !== initial)
function save() {
  if (!title.value.trim() || !instructions.value.trim()) {
    error.value = 'Add a title and some instructions before saving.'
    return
  }
  const lesson = {
    id: existing.value?.id ?? `lesson-${Date.now()}`,
    title: title.value.trim(),
    description: description.value.trim(),
    instructions: instructions.value.trim(),
    service: service.value,
    level: level.value,
  }
  if (existing.value) Object.assign(existing.value, lesson)
  else demo.lessons.unshift(lesson)
  demo.notice = 'Lesson saved to the demo library.'
  saved.value = true
  void router.push('/mockups/library')
}
</script>
<template>
  <MockPage
    :title="existing ? 'Edit lesson' : 'A new lesson'"
    description="Give students a clear starting point and room to discover the rest."
    eyebrow="Lesson library / Editor"
  >
    <template #actions
      ><Button as-child variant="ghost"
        ><RouterLink to="/mockups/library"><ArrowLeft />Library</RouterLink></Button
      ></template
    >
    <UnsavedChanges :dirty="dirty" />
    <form class="grid items-start gap-6 lg:grid-cols-[1fr_320px]" @submit.prevent="save">
      <Card class="gap-5 p-6"
        ><Field orientation="vertical"
          ><FieldLabel for="lesson-title">Lesson title</FieldLabel
          ><Input
            id="lesson-title"
            v-model="title"
            maxlength="120"
            placeholder="e.g. Your first reactive component"
            required /></Field
        ><Field orientation="vertical"
          ><FieldLabel for="lesson-description">Short description</FieldLabel
          ><Input
            id="lesson-description"
            v-model="description"
            maxlength="240"
            placeholder="What will students learn?"
        /></Field>
        <div class="flex flex-wrap gap-5">
          <Field orientation="vertical"
            ><FieldLabel for="lesson-service">Environment</FieldLabel
            ><NativeSelect id="lesson-service" v-model="service"
              ><NativeSelectOption v-for="item in services" :key="item.id" :value="item.id">{{
                item.name
              }}</NativeSelectOption></NativeSelect
            ></Field
          ><Field orientation="vertical"
            ><FieldLabel for="lesson-level">Level</FieldLabel
            ><NativeSelect id="lesson-level" v-model="level"
              ><NativeSelectOption>Beginner</NativeSelectOption
              ><NativeSelectOption>Intermediate</NativeSelectOption
              ><NativeSelectOption>Advanced</NativeSelectOption></NativeSelect
            ></Field
          >
        </div>
        <Field orientation="vertical"
          ><FieldLabel for="lesson-instructions">Instructions</FieldLabel
          ><Textarea
            id="lesson-instructions"
            v-model="instructions"
            class="min-h-64 font-mono text-sm"
            placeholder="Start with a goal, add a few steps, then offer a stretch challenge."
            required
        /></Field>
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
        <div class="flex justify-end gap-2">
          <Button as-child variant="outline"
            ><RouterLink to="/mockups/library">Cancel</RouterLink></Button
          ><Button type="submit"><Save />Save lesson</Button>
        </div></Card
      ><Card class="gap-4 p-6 lg:sticky lg:top-4"
        ><p class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Student preview
        </p>
        <h2 class="break-words text-xl font-semibold">{{ title || 'Your lesson title' }}</h2>
        <p class="text-sm text-muted-foreground">
          {{ description || 'A short introduction to the exercise.' }}
        </p>
        <p class="whitespace-pre-wrap break-words border-t border-border pt-4 text-sm leading-7">
          {{ instructions || 'Your instructions will appear here as you write.' }}
        </p></Card
      >
    </form>
  </MockPage>
</template>
