<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, BookOpen, CheckCircle2 } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import MockPage from './MockPage.vue'
import MockSessionCard from './MockSessionCard.vue'
import { demo } from './demo-store'
const sessions = computed(() =>
  demo.sessions.filter((item) => ['Live', 'Upcoming'].includes(item.status)),
)
</script>
<template>
  <MockPage
    :title="`Ready when you are, ${demo.studentProfile.name.split(' ')[0]}.`"
    eyebrow="My learning"
    description="A place to try things, ask questions, and keep getting better."
  >
    <template #actions
      ><Button as-child variant="outline"
        ><RouterLink to="/mockups/join">Join with a code<ArrowRight /></RouterLink></Button
    ></template>
    <section class="space-y-4">
      <h2 class="text-sm font-semibold">Your next sessions</h2>
      <MockSessionCard v-for="session in sessions" :key="session.id" :session="session" />
      <p
        v-if="!sessions.length"
        class="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground"
      >
        You’re all caught up. Your next session will appear here.
      </p>
    </section>
    <div class="grid gap-5 md:grid-cols-2">
      <Card class="gap-4 p-5"
        ><span class="flex items-center gap-2 text-xs text-primary"
          ><CheckCircle2 class="size-4" />Keep the momentum</span
        >
        <h2 class="text-lg font-semibold">Making sense of arrays</h2>
        <p class="text-sm leading-relaxed text-muted-foreground">
          Your instructor left feedback. Take a look and try the next challenge.
        </p>
        <Button as-child variant="outline" class="self-start"
          ><RouterLink to="/mockups/session/review?sessionId=arrays"
            >Read my feedback<ArrowRight /></RouterLink></Button></Card
      ><Card class="gap-4 p-5"
        ><BookOpen class="size-5 text-primary" />
        <h2 class="text-lg font-semibold">A little practice goes a long way</h2>
        <p class="text-sm leading-relaxed text-muted-foreground">
          Revisit the lesson notes and exercises shared with your workspace.
        </p>
        <Button as-child variant="outline" class="self-start"
          ><RouterLink to="/mockups/library">Browse resources<ArrowRight /></RouterLink></Button
      ></Card>
    </div>
  </MockPage>
</template>
