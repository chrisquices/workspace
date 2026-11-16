<script setup lang="ts">
import { watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { demo } from './demo-store'
const props = defineProps<{ instructor?: boolean }>()
const route = useRoute()
const router = useRouter()
watchEffect(() => {
  const id = String(route.query.sessionId ?? 'reactive')
  const session = demo.sessions.find((item) => item.id === id)
  if (!session) {
    void router.replace('/mockups/access/not-found')
    return
  }
  if (session.status === 'Completed') {
    void router.replace({ path: '/mockups/session/review', query: { sessionId: id } })
    return
  }
  if (session.status === 'Archived' || session.status === 'Draft') {
    void router.replace(`/mockups/sessions/${id}`)
    return
  }
  if (
    !props.instructor &&
    (demo.people.find((person) => person.id === 'sam')?.status === 'Blocked' ||
      (session.memberIds && !session.memberIds.includes('sam')))
  ) {
    void router.replace('/mockups/access/denied')
    return
  }
  if (!props.instructor && session.status === 'Upcoming') {
    void router.replace({ path: '/mockups/session/lobby', query: { sessionId: id } })
    return
  }
  if (!props.instructor && demo.roomBlocks[id]?.includes('Sam Rivera'))
    void router.replace('/mockups/access/removed')
})
</script>
<template><span class="sr-only">Room access checked in preview</span></template>
