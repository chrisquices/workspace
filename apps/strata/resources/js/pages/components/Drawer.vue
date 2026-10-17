<script setup lang="ts">
import {reactive} from "vue"
import { Button } from 'workspace-packages/ui/button'
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from 'workspace-packages/ui/drawer'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const drawerStates = reactive<Record<string, boolean>>({demo1: false, demo2: false})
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

        <!-- Open drawer -->
        <Button @click="drawerStates.demo1 = true" variant="secondary">
          Open drawer
        </Button>
        <Drawer v-model:open="drawerStates.demo1">
          <DrawerContent>
            <div class="mx-auto w-full max-w-sm">
              <DrawerHeader>
                <DrawerTitle>Drawer title</DrawerTitle>
                <DrawerDescription>Drag the handle down, tap outside, or use the buttons to close.</DrawerDescription>
              </DrawerHeader>
              <DrawerFooter>
                <DrawerClose as-child>

                  <!-- Confirm -->
                  <Button variant="primary" block>
                    Confirm
                  </Button>
                </DrawerClose>
                <DrawerClose as-child>

                  <!-- Cancel -->
                  <Button variant="secondary" block>
                    Cancel
                  </Button>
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

        <!-- Open side drawer -->
        <Button @click="drawerStates.demo2 = true" variant="secondary">
          Open side drawer
        </Button>

        <!-- Side panel -->
        <Drawer direction="right" v-model:open="drawerStates.demo2">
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

                <!-- Done -->
                <Button variant="primary" block>
                  Done
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
