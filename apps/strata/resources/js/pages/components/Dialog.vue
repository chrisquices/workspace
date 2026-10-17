<script setup lang="ts">
import {reactive} from "vue"
import { Button } from 'workspace-packages/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const dialogStates = reactive<Record<string, boolean>>({demo1: false, demo2: false})
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Dialog</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A modal window overlaid on the page — title, description, body, and a footer of actions.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Open dialog -->
        <Button @click="dialogStates.demo1 = true" variant="secondary">
          Open dialog
        </Button>

        <!-- Dialog title -->
        <Dialog
          v-model:open="dialogStates.demo1">
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Dialog title</DialogTitle>
            </DialogHeader>

            <div class="flex flex-col gap-4 text-sm text-foreground-muted">
              <p>Make changes to your workspace here. Click save when you're done.</p>
            </div>

            <DialogFooter>
              <DialogClose as-child>

                <!-- Cancel -->
                <Button variant="secondary">
                  Cancel
                </Button>
              </DialogClose>
              <DialogClose as-child>

                <!-- Save -->
                <Button variant="primary">
                  Save
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With body content -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With body content</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Edit profile -->
        <Button @click="dialogStates.demo2 = true" variant="secondary">
          Edit profile
        </Button>

        <!-- Edit profile -->
        <Dialog
          v-model:open="dialogStates.demo2">
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit profile</DialogTitle>
            </DialogHeader>

            <div class="flex flex-col gap-4 text-sm text-foreground-muted">
              <p>Name, email, and role fields would go here.</p>
              <p>The dialog grows to fit its content up to a max width.</p>
            </div>

            <DialogFooter>
              <DialogClose as-child>

                <!-- Cancel -->
                <Button variant="secondary">
                  Cancel
                </Button>
              </DialogClose>
              <DialogClose as-child>

                <!-- Save changes -->
                <Button variant="primary">
                  Save changes
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
