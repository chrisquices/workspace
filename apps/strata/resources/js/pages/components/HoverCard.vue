<script setup lang="ts">
import { CalendarDays } from '@lucide/vue'
import { Avatar, AvatarFallback, AvatarImage } from '@components/avatar'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@components/hover-card'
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
    <ComponentHeaderTitle>Hover Card</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A popover that appears on hover — for previewing content behind a link or trigger.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <HoverCard>
          <HoverCardTrigger
            class="cursor-default text-sm text-foreground underline decoration-border underline-offset-4 outline-none"
          >
            @nextjs
          </HoverCardTrigger>
          <HoverCardContent>
            <div class="flex gap-4">
              <Avatar size="lg">
                <AvatarImage :src="testImg" alt="@nextjs" />
                <AvatarFallback>VC</AvatarFallback>
              </Avatar>
              <div class="flex flex-col gap-1">
                <h4 class="text-sm font-semibold text-foreground">@nextjs</h4>
                <p class="text-sm text-foreground-muted">The React Framework — created and maintained by @vercel.</p>
                <div class="mt-1 flex items-center gap-1.5 text-xs text-foreground-subtle">
                  <CalendarDays class="size-3" />
                  <span>Joined December 2021</span>
                </div>
              </div>
            </div>
          </HoverCardContent>
        </HoverCard>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
