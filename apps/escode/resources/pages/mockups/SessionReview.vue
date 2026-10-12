<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Card } from 'workspace-packages/ui/card'
import { Textarea } from 'workspace-packages/ui/textarea'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import MockPage from './MockPage.vue'
import { demo } from './demo-store'
import { workKey, reviewFor } from './mock-work'
const route = useRoute()
const session = computed(() =>
  demo.sessions.find((item) => item.id === (route.query.sessionId ?? 'arrays')),
)
const selected = ref(typeof route.query.person === 'string' ? route.query.person : 'sam')
const personId = computed(() => (demo.role === 'instructor' ? selected.value : 'sam'))
const members = computed(() =>
  demo.people.filter(
    (person) =>
      person.role === 'Student' &&
      person.status === 'Active' &&
      (!session.value?.memberIds || session.value.memberIds.includes(person.id)),
  ),
)
const submission = computed(
  () => demo.submissions[workKey(session.value?.id ?? '', personId.value)],
)
const feedback = computed(() => reviewFor(session.value?.id ?? '', personId.value))
const files = computed(() =>
  Object.entries(submission.value?.files ?? {})
    .filter(([service]) => session.value?.services.includes(service))
    .flatMap(([service, values]) =>
      values.map((file) => ({ ...file, key: `${service}/${file.path}` })),
    ),
)
const selectedFile = ref('')
const file = computed(
  () => files.value.find((item) => item.key === selectedFile.value) ?? files.value[0],
)
function publish() {
  feedback.value.published = feedback.value.draft.trim()
  demo.notice = 'Feedback shared with this student in the preview.'
}
</script>
<template>
  <MockPage
    v-if="session"
    :title="session.name"
    description="Review the work, then make the next step clear."
    eyebrow="Session recap"
  >
    <template #actions
      ><Button as-child variant="outline"
        ><RouterLink to="/mockups/sessions">Back to sessions</RouterLink></Button
      ><Button v-if="session.status === 'Live'" as-child
        ><RouterLink
          :to="{
            path: demo.role === 'instructor' ? '/mockups/session/admin' : '/mockups/session/user',
            query: { sessionId: session.id },
          }"
          >Return to room</RouterLink
        ></Button
      ><Button v-if="demo.role === 'instructor'" as-child variant="outline"
        ><RouterLink
          :to="{
            path: '/mockups/session/create',
            query: { topic: session.name + ' · Part 2', services: session.services.join(',') },
          }"
          >Plan a follow-up</RouterLink
        ></Button
      ></template
    >
    <div class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <Badge :variant="session.status === 'Live' ? 'success' : 'secondary'">{{
        session.status === 'Live' ? 'Session still live' : session.status
      }}</Badge
      ><span>{{ session.duration }} minutes</span><span>{{ session.services.join(' / ') }}</span>
    </div>
    <div class="grid items-start gap-5 lg:grid-cols-[200px_1fr_300px]">
      <aside class="space-y-3">
        <h2 class="text-xs font-semibold uppercase text-muted-foreground">
          {{ demo.role === 'instructor' ? 'Student work' : 'Your work' }}
        </h2>
        <template v-if="demo.role === 'instructor'"
          ><Button
            v-for="person in members"
            :key="person.id"
            :variant="selected === person.id ? 'secondary' : 'ghost'"
            class="h-auto w-full justify-start whitespace-normal py-3 text-left"
            @click="selected = person.id"
            ><span
              ><span class="block">{{ person.name }}</span
              ><span class="block text-xs font-normal text-muted-foreground">{{
                demo.submissions[workKey(session.id, person.id)] ? 'Submitted' : 'Not submitted'
              }}</span></span
            ></Button
          ></template
        >
        <p v-else class="text-xs leading-6 text-muted-foreground">
          A submission is a snapshot. Returning to your editor does not change it until you submit
          again.
        </p>
      </aside>
      <div class="space-y-5">
        <Card class="gap-4 p-5"
          ><template v-if="submission"
            ><div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-sm font-semibold">Submitted work</h2>
              <span class="text-xs text-muted-foreground">{{ submission.submittedAt }}</span>
            </div>
            <NativeSelect v-model="selectedFile" aria-label="Submitted file"
              ><NativeSelectOption v-if="!selectedFile" value="">{{
                file?.key ?? 'No files'
              }}</NativeSelectOption
              ><NativeSelectOption v-for="item in files" :key="item.key" :value="item.key">{{
                item.key
              }}</NativeSelectOption></NativeSelect
            >
            <pre class="min-h-64 overflow-auto rounded-lg bg-background p-4 text-xs leading-7">{{
              file?.code || 'This file is empty.'
            }}</pre>
          </template>
          <div v-else class="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
            <h2 class="font-semibold">No work submitted yet</h2>
            <p class="max-w-sm text-sm text-muted-foreground">
              {{
                demo.role === 'instructor'
                  ? 'This learner’s code will appear here after they submit.'
                  : 'Open your workspace and use Finish & submit to save a snapshot.'
              }}
            </p>
            <Button
              v-if="demo.role === 'user' && session.status === 'Live'"
              as-child
              variant="outline"
              ><RouterLink :to="{ path: '/mockups/session/user', query: { sessionId: session.id } }"
                >Open my workspace</RouterLink
              ></Button
            >
          </div></Card
        ><Card class="p-5"
          ><h2 class="font-semibold">The brief</h2>
          <p class="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
            {{ session.instructions || 'No brief was added.' }}
          </p>
          <RouterLink to="/mockups/library" class="text-sm underline"
            >Review learning resources</RouterLink
          ></Card
        >
      </div>
      <Card class="p-5"
        ><template v-if="demo.role === 'instructor'"
          ><h2 class="text-sm font-semibold">
            Feedback for
            {{ members.find((person) => person.id === selected)?.name ?? 'this learner' }}
          </h2>
          <form class="space-y-4" @submit.prevent="publish">
            <label for="review-feedback" class="text-xs text-muted-foreground"
              >One thing that worked, one next step</label
            ><Textarea
              id="review-feedback"
              v-model="feedback.draft"
              class="min-h-48"
              required
              maxlength="3000"
            />
            <p class="text-xs text-muted-foreground">
              {{
                feedback.published === feedback.draft && feedback.published
                  ? 'Shared with this learner'
                  : 'Draft saved in this preview'
              }}
            </p>
            <Button type="submit" :disabled="!feedback.draft.trim()">{{
              feedback.published ? 'Update feedback' : 'Share feedback'
            }}</Button>
          </form></template
        ><template v-else
          ><h2 class="text-sm font-semibold">From your instructor</h2>
          <p class="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
            {{
              feedback.published ||
              'No feedback yet. Check back after your instructor reviews your work.'
            }}
          </p>
          <label for="review-notes" class="text-sm font-medium">A note to your future self</label
          ><Textarea
            id="review-notes"
            v-model="feedback.notes"
            placeholder="What clicked? What will you try next?"
          />
          <p class="text-xs text-muted-foreground">
            Your private note is saved automatically in this preview.
          </p></template
        ></Card
      >
    </div>
  </MockPage>
  <MockPage v-else title="Session not found" description="This session is no longer in the preview."
    ><Button as-child
      ><RouterLink to="/mockups/sessions">Back to sessions</RouterLink></Button
    ></MockPage
  >
</template>
