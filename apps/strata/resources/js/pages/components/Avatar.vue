<script setup lang="ts">
import { Avatar, AvatarFallback, AvatarImage } from '@components/avatar'
import testImg from '@assets/demo/img-1080x1080.png?url'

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
          <Avatar size="sm">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>
          <Avatar size="default">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>
          <Avatar size="lg">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>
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
          <Avatar size="lg">
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>
          <Avatar size="lg">
            <AvatarFallback>TF</AvatarFallback>
          </Avatar>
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
          <Avatar size="lg" status="online">
            <AvatarImage :src="testImg" alt="AM" />
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>
          <Avatar size="lg" status="away">
            <AvatarFallback>TF</AvatarFallback>
          </Avatar>
          <Avatar size="lg" status="busy">
            <AvatarFallback>JD</AvatarFallback>
          </Avatar>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
