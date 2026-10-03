<script setup lang="ts">
import { AspectRatio } from '@components/aspect-ratio'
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
    <ComponentHeaderTitle>Aspect Ratio</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Constrains its content to a fixed width-to-height ratio. Pass any child; it fills the box.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- 16 / 9 -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>16 / 9</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-[22rem] max-w-full overflow-hidden rounded-lg border border-border">
          <AspectRatio :ratio="16 / 9">
            <img :src="testImg" alt="" class="size-full object-cover" draggable="false">
          </AspectRatio>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- 4 / 3 -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>4 / 3</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-72 max-w-full overflow-hidden rounded-lg border border-border">
          <AspectRatio :ratio="4 / 3">
            <img :src="testImg" alt="" class="size-full object-cover" draggable="false">
          </AspectRatio>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- 1 / 1 -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>1 / 1</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-40 max-w-full overflow-hidden rounded-lg border border-border">
          <AspectRatio :ratio="1">
            <img :src="testImg" alt="" class="size-full object-cover" draggable="false">
          </AspectRatio>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
