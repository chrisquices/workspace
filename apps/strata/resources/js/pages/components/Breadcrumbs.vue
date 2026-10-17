<script setup lang="ts">
import { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from 'workspace-packages/ui/breadcrumb'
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
    <ComponentHeaderTitle>Breadcrumbs</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Shows the path to the current page. Collapses to first / ⋯ / parent / current past four levels.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Breadcrumb>
          <BreadcrumbList>

            <!-- new-tab -->
            <BreadcrumbItem>
              <BreadcrumbLink href="#">new-tab</BreadcrumbLink>
            </BreadcrumbItem>

            <!-- Separator -->
            <BreadcrumbSeparator />

            <!-- assets -->
            <BreadcrumbItem>
              <BreadcrumbLink href="#">assets</BreadcrumbLink>
            </BreadcrumbItem>

            <!-- Separator -->
            <BreadcrumbSeparator />

            <!-- video -->
            <BreadcrumbItem>
              <BreadcrumbPage>video</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Collapsed -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Collapsed</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Breadcrumb>
          <BreadcrumbList>

            <!-- new-tab -->
            <BreadcrumbItem>
              <BreadcrumbLink href="#">new-tab</BreadcrumbLink>
            </BreadcrumbItem>

            <!-- Separator -->
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbEllipsis />
            </BreadcrumbItem>

            <!-- Separator -->
            <BreadcrumbSeparator />

            <!-- sessions -->
            <BreadcrumbItem>
              <BreadcrumbLink href="#">sessions</BreadcrumbLink>
            </BreadcrumbItem>

            <!-- Separator -->
            <BreadcrumbSeparator />

            <!-- Hot Topic -->
            <BreadcrumbItem>
              <BreadcrumbPage>Hot Topic</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Two levels -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Two levels</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Breadcrumb>
          <BreadcrumbList>

            <!-- Home -->
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Home</BreadcrumbLink>
            </BreadcrumbItem>

            <!-- Separator -->
            <BreadcrumbSeparator />

            <!-- Settings -->
            <BreadcrumbItem>
              <BreadcrumbPage>Settings</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
