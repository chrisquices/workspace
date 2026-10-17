<script setup lang="ts">
import { Bubble, BubbleContent, BubbleGroup, BubbleReactions } from 'workspace-packages/ui/bubble'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const variants = ['primary', 'secondary', 'success', 'info', 'warning', 'destructive', 'link'] as const
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Bubble</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A chat message bubble — aligned left or right, with variants and optional reactions.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Conversation -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Conversation</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <BubbleGroup class="w-full max-w-md">
          <Bubble variant="secondary" align="start">
            <BubbleContent>Hey! Did you get a chance to look at the mockups?</BubbleContent>
          </Bubble>
          <Bubble variant="primary" align="end">
            <BubbleContent>Yeah — they look great. Shipping the tokens now.</BubbleContent>
          </Bubble>
          <Bubble variant="secondary" align="start">
            <BubbleContent>Perfect. Ping me if anything's off.</BubbleContent>
          </Bubble>
          <Bubble variant="primary" align="end">
            <BubbleContent>Will do 👍</BubbleContent>
          </Bubble>
        </BubbleGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Variants -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Variants</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">
          <Bubble v-for="v in variants" :key="v" :variant="v" align="start">
            <BubbleContent class="capitalize">{{ v }} bubble</BubbleContent>
          </Bubble>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With reactions -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With reactions</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="py-4">
          <Bubble variant="primary" align="start">
            <BubbleContent>Nailed the launch 🚀</BubbleContent>

            <BubbleReactions side="bottom" align="end">🎉 3</BubbleReactions>
          </Bubble>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
