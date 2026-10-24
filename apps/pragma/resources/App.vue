<script setup lang="ts">
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from 'workspace-packages/ui/empty'
import {
  SidepanelContent,
  SidepanelDescription,
  SidepanelHeader,
  SidepanelMain,
  SidepanelTitle,
} from '@components/sidepanel'
import SidePanelLayout from '@layouts/SidePanelLayout.vue'
</script>

<template>
  <SidePanelLayout>
    <SidepanelHeader class="h-auto min-h-topbar-height shrink-0 gap-y-1 py-3">
      <SidepanelTitle>Extension</SidepanelTitle>
      <SidepanelDescription>Side panel</SidepanelDescription>
    </SidepanelHeader>

    <SidepanelMain>
      <SidepanelContent class="flex flex-col">

        <!-- Your panel is ready -->
        <Empty class="shrink-0 px-2">
          <EmptyHeader>
            <EmptyTitle>Your panel is ready</EmptyTitle>
            <EmptyDescription>There is nothing to show here yet.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </SidepanelContent>
    </SidepanelMain>
  </SidePanelLayout>
</template>
