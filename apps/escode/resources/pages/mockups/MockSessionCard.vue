<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, Clock3, Users } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Card } from 'workspace-packages/ui/card'
import { demo, sessionQuery, type DemoSession } from './demo-store'
const props = defineProps<{ session: DemoSession }>()
const destination = computed(() =>
  props.session.status === 'Live'
    ? {
        path: demo.role === 'instructor' ? '/mockups/session/admin' : '/mockups/session/lobby',
        query: sessionQuery(props.session),
      }
    : props.session.status === 'Completed'
      ? { path: '/mockups/session/review', query: { sessionId: props.session.id } }
      : { path: `/mockups/sessions/${props.session.id}` },
)
</script>
<template>
  <Card class="gap-0 p-0" :class="session.status === 'Live' ? 'border-primary/40' : ''"
    ><div class="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
      <div class="min-w-0 flex-1 space-y-3">
        <div class="flex items-center gap-2">
          <Badge :variant="session.status === 'Live' ? 'success' : 'secondary'" size="sm">{{
            session.status
          }}</Badge
          ><span class="text-xs text-muted-foreground">{{
            session.services
              .map((service) =>
                service === 'javascript'
                  ? 'JavaScript'
                  : service === 'php'
                    ? 'PHP'
                    : service[0]!.toUpperCase() + service.slice(1),
              )
              .join(' / ')
          }}</span>
        </div>
        <div class="space-y-1">
          <RouterLink
            :to="`/mockups/sessions/${session.id}`"
            class="text-base font-semibold hover:underline"
            >{{ session.name }}</RouterLink
          >
          <p class="text-sm text-muted-foreground">{{ session.description }}</p>
        </div>
        <div class="flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span class="flex items-center gap-1.5"
            ><Clock3 class="size-3.5" />{{ session.time }}</span
          ><span class="flex items-center gap-1.5"
            ><Users class="size-3.5" />{{ session.members }} members</span
          >
        </div>
      </div>
      <Button as-child :variant="session.status === 'Live' ? 'primary' : 'outline'" size="sm"
        ><RouterLink :to="destination"
          >{{
            session.status === 'Live'
              ? 'Join session'
              : session.status === 'Completed'
                ? 'View recap'
                : 'View session'
          }}<ArrowRight /></RouterLink
      ></Button></div
  ></Card>
</template>
