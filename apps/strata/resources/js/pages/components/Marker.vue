<script setup lang="ts">
import { CircleCheck, Clock, Info } from '@lucide/vue'
import { Marker, MarkerContent, MarkerIcon } from 'workspace-packages/ui/marker'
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
    <ComponentHeaderTitle>Marker</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      An inline label row — for timeline dividers, status notes, and section headings.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-md flex-col gap-4">

          <!-- 3 files were attached to this thread. -->
          <Marker>
            <MarkerIcon><Info /></MarkerIcon>
            <MarkerContent>3 files were attached to this thread.</MarkerContent>
          </Marker>

          <!-- Deployment completed successfully. -->
          <Marker>
            <MarkerIcon><CircleCheck /></MarkerIcon>
            <MarkerContent>Deployment completed successfully.</MarkerContent>
          </Marker>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Separator -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Separator</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-md flex-col gap-4">

          <!-- Today -->
          <Marker variant="separator">
            <MarkerContent>Today</MarkerContent>
          </Marker>

          <!-- Yesterday -->
          <Marker variant="separator">
            <MarkerIcon><Clock /></MarkerIcon>
            <MarkerContent>Yesterday</MarkerContent>
          </Marker>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Border -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Border</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-full max-w-md">

          <!-- Recent activity -->
          <Marker variant="border">
            <MarkerContent>Recent activity</MarkerContent>
          </Marker>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
