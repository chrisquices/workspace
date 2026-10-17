<script setup lang="ts">
import { CalendarDays } from '@lucide/vue'
import { Avatar, AvatarFallback, AvatarImage } from 'workspace-packages/ui/avatar'
import { HoverCard, HoverCardContent, HoverCardTrigger } from 'workspace-packages/ui/hover-card'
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

        <!-- @nextjs -->
        <HoverCard>
          <HoverCardTrigger
            class="cursor-default text-sm text-foreground underline decoration-border underline-offset-4 outline-none">
            @nextjs
          </HoverCardTrigger>

          <HoverCardContent>
            <div class="flex gap-4">

              <!-- @nextjs -->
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
