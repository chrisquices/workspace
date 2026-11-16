<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, BookOpen, Plus } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import MockPage from './MockPage.vue'
import MockSessionCard from './MockSessionCard.vue'
import { demo } from './demo-store'

defineOptions({ name: 'MockDashboard' })
const sessions = computed(() =>
  demo.sessions
    .filter((session) => ['Live', 'Upcoming', 'Draft'].includes(session.status))
    .slice(0, 3),
)
</script>
<template>
  <MockPage
    :title="`Hello, ${demo.profile.name.split(' ')[0]}.`"
    eyebrow="Your teaching workspace"
    description="Pick up a session, or make room for a new idea."
  >
    <template #actions
      ><Button as-child
        ><RouterLink to="/mockups/session/create"><Plus />New session</RouterLink></Button
      ></template
    >
    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold">Coming up</h2>
        <Button as-child variant="ghost" size="sm"
          ><RouterLink to="/mockups/sessions">All sessions<ArrowRight /></RouterLink
        ></Button>
      </div>
      <MockSessionCard v-for="session in sessions" :key="session.id" :session="session" /><Card
        v-if="!sessions.length"
        class="p-6 text-center text-sm text-muted-foreground"
        >Your next session starts with an idea. Create one above.</Card
      >
    </section>
    <div class="grid gap-4 md:grid-cols-2">
      <Card class="gap-3 p-5"
        ><BookOpen class="size-5 text-primary" />
        <h2 class="text-sm font-semibold">A head start for your next class</h2>
        <p class="text-xs leading-relaxed text-muted-foreground">
          Turn a lesson into a session. Your instructions and environment will come with it.
        </p>
        <Button as-child variant="outline" size="sm" class="self-start"
          ><RouterLink to="/mockups/library"
            >Browse lesson library<ArrowRight /></RouterLink></Button></Card
      ><Card class="gap-3 p-5"
        ><h2 class="text-sm font-semibold">Close the loop</h2>
        <p class="text-xs leading-relaxed text-muted-foreground">
          Making sense of arrays is complete. Review student work and leave a useful next step.
        </p>
        <Button as-child variant="outline" size="sm" class="self-start"
          ><RouterLink to="/mockups/session/review?sessionId=arrays"
            >Open session recap<ArrowRight /></RouterLink></Button
      ></Card>
    </div>
  </MockPage>
</template>
