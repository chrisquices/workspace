<script setup lang="ts">
import { Avatar, AvatarFallback, AvatarImage } from 'workspace-packages/ui/avatar'
import testImg from '@assets/img-1080x1080.png?url'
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
    <ComponentHeaderTitle>Avatar</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A user image with an initials fallback when the picture is missing.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Sizes -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Sizes</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-3">

          <!-- AM -->
          <Avatar size="sm">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>

          <!-- AM -->
          <Avatar size="default">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>

          <!-- AM -->
          <Avatar size="lg">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>

          <!-- AM -->
          <Avatar size="xl">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Fallback -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Fallback</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-3">

          <!-- AM -->
          <Avatar size="lg">
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>

          <!-- TF -->
          <Avatar size="lg">
            <AvatarFallback>TF</AvatarFallback>
          </Avatar>

          <!-- JD -->
          <Avatar size="lg">
            <AvatarFallback>JD</AvatarFallback>
          </Avatar>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Status -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Status</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-3">

          <!-- AM -->
          <Avatar size="lg" status="online">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>

          <!-- TF -->
          <Avatar size="lg" status="away">
            <AvatarFallback>TF</AvatarFallback>
          </Avatar>

          <!-- JD -->
          <Avatar size="lg" status="busy">
            <AvatarFallback>JD</AvatarFallback>
          </Avatar>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
