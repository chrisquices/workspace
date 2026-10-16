<script setup lang="ts">
import { Button } from 'workspace-packages/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from 'workspace-packages/ui/drawer'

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
    <ComponentHeaderTitle>Drawer</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A panel that slides in from an edge of the screen. Draggable, built on vaul.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Bottom -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Bottom</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Drawer>
          <DrawerTrigger as-child>
            <Button variant="secondary">Open drawer</Button>
          </DrawerTrigger>
          <DrawerContent>
            <div class="mx-auto w-full max-w-sm">
              <DrawerHeader>
                <DrawerTitle>Drawer title</DrawerTitle>
                <DrawerDescription>Drag the handle down, tap outside, or use the buttons to close.</DrawerDescription>
              </DrawerHeader>
              <DrawerFooter>
                <DrawerClose as-child>
                  <Button variant="primary" block>Confirm</Button>
                </DrawerClose>
                <DrawerClose as-child>
                  <Button variant="secondary" block>Cancel</Button>
                </DrawerClose>
              </DrawerFooter>
            </div>
          </DrawerContent>
        </Drawer>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Right -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Right</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Drawer direction="right">
          <DrawerTrigger as-child>
            <Button variant="secondary">Open side drawer</Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Side panel</DrawerTitle>
              <DrawerDescription>Slides in from the right edge.</DrawerDescription>
            </DrawerHeader>
            <div class="flex-1 overflow-y-auto p-6 text-sm text-foreground-muted">
              Body content sits between the header and footer, scrolling if it overflows.
            </div>
            <DrawerFooter>
              <DrawerClose as-child>
                <Button variant="primary" block>Done</Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
