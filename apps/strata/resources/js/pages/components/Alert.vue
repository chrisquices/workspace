<script setup lang="ts">
import { CircleCheck, CircleX, Info, TriangleAlert } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from 'workspace-packages/ui/alert'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Alert</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A static callout for a short, important message. Icon column plus title and optional description.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Variants -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Variants</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Heads up -->
        <Alert>
          <Info />
          <AlertTitle>Heads up</AlertTitle>
          <AlertDescription>This kit ports to Vue 3 — reka-ui supplies behavior, these styles supply the look.</AlertDescription>
        </Alert>

        <!-- Heads up -->
        <Alert variant="secondary">
          <Info />
          <AlertTitle>Heads up</AlertTitle>
          <AlertDescription>This kit ports to Vue 3 — reka-ui supplies behavior, these styles supply the look.</AlertDescription>
        </Alert>

        <!-- Saved -->
        <Alert variant="success">
          <CircleCheck />
          <AlertTitle>Saved</AlertTitle>
          <AlertDescription>Your changes are synced across devices.</AlertDescription>
        </Alert>

        <!-- Storage almost full -->
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>Storage almost full</AlertTitle>
          <AlertDescription>You're using 92% of your space.</AlertDescription>
        </Alert>

        <!-- New version available -->
        <Alert variant="info">
          <Info />
          <AlertTitle>New version available</AlertTitle>
          <AlertDescription>Refresh to update to the latest build.</AlertDescription>
        </Alert>

        <!-- Session expired -->
        <Alert variant="destructive">
          <CircleX />
          <AlertTitle>Session expired</AlertTitle>
          <AlertDescription>You were signed out. Sign in again to keep working.</AlertDescription>
        </Alert>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
