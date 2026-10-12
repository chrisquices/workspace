<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ArrowUpRight, BookOpen, HelpCircle } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from 'workspace-packages/ui/accordion'
import MockPage from './MockPage.vue'
import { demo } from './demo-store'
defineOptions({ name: 'MockHelp' })
const groups = [
  {
    title: 'Teach',
    role: 'instructor' as const,
    links: [
      { label: 'Instructor overview', to: '/mockups' },
      { label: 'All sessions', to: '/mockups/sessions' },
      { label: 'Create & schedule a session', to: '/mockups/session/create' },
      { label: 'Session overview & settings', to: '/mockups/sessions/reactive' },
      { label: 'Instructor editor & member grid', to: '/mockups/session/admin?sessionId=reactive' },
      { label: 'Review work & give feedback', to: '/mockups/session/review?sessionId=arrays' },
    ],
  },
  {
    title: 'Learn',
    role: 'user' as const,
    links: [
      { label: 'Student home', to: '/mockups/learn' },
      { label: 'Join by code', to: '/mockups/join' },
      { label: 'Before joining a call', to: '/mockups/session/lobby?sessionId=reactive' },
      { label: 'Waiting for the instructor', to: '/mockups/session/lobby?sessionId=functions' },
      { label: 'Student editor & chat', to: '/mockups/session/user?sessionId=reactive' },
      { label: 'Feedback & reflection', to: '/mockups/session/review?sessionId=arrays' },
    ],
  },
  {
    title: 'Manage the workspace',
    role: 'instructor' as const,
    links: [
      { label: 'Lesson library', to: '/mockups/library' },
      { label: 'Write a lesson', to: '/mockups/library/new' },
      { label: 'People & invitations', to: '/mockups/people' },
      { label: 'Notifications', to: '/mockups/notifications' },
      { label: 'All screens, dialogs & recovery states', to: '/mockups/flows' },
      { label: 'Workspace settings', to: '/mockups/workspace' },
      { label: 'Editor preferences', to: '/mockups/settings/editor' },
      { label: 'Profile, preferences & security', to: '/mockups/settings' },
    ],
  },
  {
    title: 'Access & recovery',
    role: 'user' as const,
    links: [
      { label: 'Private sign-in', to: '/mockups/login' },
      { label: 'Password recovery', to: '/mockups/recovery' },
      { label: 'Accept an invitation', to: '/mockups/invitation' },
      { label: 'Expired invitation', to: '/mockups/access/expired' },
      { label: 'Access denied', to: '/mockups/access/denied' },
      { label: 'Page not found', to: '/mockups/access/not-found' },
    ],
  },
]
const questions = [
  {
    title: 'How do people get access?',
    body: 'Pragma is a private workspace. Instructors invite people by email. There is no public registration page.',
  },
  {
    title: 'Can students work in different environments?',
    body: 'An instructor chooses the available services when creating a session. Students can switch between those services from their editor toolbar.',
  },
  {
    title: 'How does an instructor follow student work?',
    body: 'Open the Members tab in the instructor workspace. Switch between a grid and list, filter raised hands, and open a student editor for a closer look.',
  },
  {
    title: 'What works in this preview?',
    body: 'Navigation, forms, filters, local messages, session setup, moderation, lesson editing, and preferences work with sample data. Reloading resets those changes. No email, video call, code execution, or backend request is performed by the mockup flows.',
  },
]
</script>
<template>
  <MockPage
    title="Find your way around."
    description="A quick guide to Pragma, and every screen in this UI preview."
    eyebrow="Help & preview guide"
  >
    <div class="grid gap-4 md:grid-cols-2">
      <Card v-for="group in groups" :key="group.title" class="gap-4 p-5"
        ><h2 class="flex items-center gap-2 text-sm font-semibold">
          <BookOpen class="size-4 text-primary" />{{ group.title }}
        </h2>
        <div class="flex flex-col gap-1">
          <Button
            v-for="link in group.links"
            :key="link.to"
            as-child
            variant="ghost"
            size="sm"
            class="justify-between font-normal"
            ><RouterLink :to="link.to" @click="demo.role = group.role"
              >{{ link.label }}<ArrowUpRight /></RouterLink
          ></Button></div
      ></Card>
    </div>
    <Card class="p-6"
      ><h2 class="flex items-center gap-2 text-base font-semibold">
        <HelpCircle class="size-5 text-primary" />A few useful answers
      </h2>
      <Accordion type="single" collapsible
        ><AccordionItem
          v-for="(question, index) in questions"
          :key="question.title"
          :value="String(index)"
          ><AccordionTrigger class="text-left text-sm">{{ question.title }}</AccordionTrigger
          ><AccordionContent class="text-sm leading-7 text-muted-foreground">{{
            question.body
          }}</AccordionContent></AccordionItem
        ></Accordion
      ></Card
    >
  </MockPage>
</template>
