<script setup lang="ts">
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from 'workspace-packages/ui/message-scroller'
import { Bubble, BubbleContent } from 'workspace-packages/ui/bubble'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const messages = Array.from({ length: 14 }, (_, i) => ({
  id: `m${i}`,
  mine: i % 3 === 0,
  text: [
    'Kicking off the token audit now.',
    'Sounds good — ping me if anything looks off.',
    'Found a few dead classes in the older components.',
    'bg-surface-muted was silently rendering transparent 😅',
    'Swapped them all for surface / secondary / accent.',
    'Re-scanned the whole src tree — zero left.',
    'Nice. Ship it.',
  ][i % 7],
}))
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Message Scroller</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A virtualized-friendly chat viewport that pins to the latest message, with a scroll-to-bottom button.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Chat viewport -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Chat viewport</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <MessageScrollerProvider>
          <MessageScroller class="h-96 w-full max-w-md overflow-hidden rounded-lg border border-border">
            <MessageScrollerViewport class="p-4">
              <MessageScrollerContent class="!gap-4">
                <MessageScrollerItem
                  v-for="(m, i) in messages"
                  :key="m.id"
                  :message-id="m.id"
                  :scroll-anchor="i === messages.length - 1"
                >
                  <Bubble :variant="m.mine ? 'primary' : 'secondary'" :align="m.mine ? 'end' : 'start'">
                    <BubbleContent>{{ m.text }}</BubbleContent>
                  </Bubble>
                </MessageScrollerItem>
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton direction="end" />
          </MessageScroller>
        </MessageScrollerProvider>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
