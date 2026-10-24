<script setup lang="ts">
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from 'workspace-packages/ui/empty'
import NewTabLayout from '@layouts/NewTabLayout.vue'
</script>

<template>
  <NewTabLayout>

    <!-- Extension -->
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Extension</EmptyTitle>
        <EmptyDescription>Your new tab is ready.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </NewTabLayout>
</template>
