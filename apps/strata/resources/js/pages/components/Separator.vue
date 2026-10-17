<script setup lang="ts">
import { Separator } from 'workspace-packages/ui/separator'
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
    <ComponentHeaderTitle>Separator</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A thin rule that visually or semantically divides content — horizontal or vertical.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Horizontal -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Horizontal</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="max-w-sm">
          <div class="flex flex-col gap-1">
            <h4 class="text-sm font-medium text-foreground">Strata UI</h4>
            <p class="text-sm text-foreground-muted">A tokenized component catalog.</p>
          </div>

          <!-- Separator -->
          <Separator class="my-4" />
          <div class="flex h-5 items-center gap-4 text-sm text-foreground-muted">
            <span>Blog</span>

            <!-- Separator -->
            <Separator orientation="vertical" />
            <span>Docs</span>

            <!-- Separator -->
            <Separator orientation="vertical" />
            <span>Source</span>
          </div>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Vertical -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Vertical</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex h-10 items-center gap-4 text-sm text-foreground">
          <span>Profile</span>

          <!-- Separator -->
          <Separator orientation="vertical" />
          <span>Settings</span>

          <!-- Separator -->
          <Separator orientation="vertical" />
          <span>Sign out</span>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
