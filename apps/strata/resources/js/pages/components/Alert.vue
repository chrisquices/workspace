<script setup lang="ts">
import { CircleCheck, CircleX, Info, TriangleAlert } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@components/alert'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'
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

        <Alert>
          <Info />
          <AlertTitle>Heads up</AlertTitle>
          <AlertDescription>This kit ports to Vue 3 — reka-ui supplies behavior, these styles supply the look.</AlertDescription>
        </Alert>

        <Alert variant="secondary">
          <Info />
          <AlertTitle>Heads up</AlertTitle>
          <AlertDescription>This kit ports to Vue 3 — reka-ui supplies behavior, these styles supply the look.</AlertDescription>
        </Alert>

        <Alert variant="success">
          <CircleCheck />
          <AlertTitle>Saved</AlertTitle>
          <AlertDescription>Your changes are synced across devices.</AlertDescription>
        </Alert>

        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>Storage almost full</AlertTitle>
          <AlertDescription>You're using 92% of your space.</AlertDescription>
        </Alert>

        <Alert variant="info">
          <Info />
          <AlertTitle>New version available</AlertTitle>
          <AlertDescription>Refresh to update to the latest build.</AlertDescription>
        </Alert>

        <Alert variant="destructive">
          <CircleX />
          <AlertTitle>Session expired</AlertTitle>
          <AlertDescription>You were signed out. Sign in again to keep working.</AlertDescription>
        </Alert>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
