<script setup lang="ts">
import { ref } from 'vue'
import { Plus } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogIcon,
  AlertDialogTitle,
  AlertDialogTrigger,
} from 'workspace-packages/ui/alert-dialog'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const defaultDialogIsOpen = ref(false)
const destructiveDialogIsOpen = ref(false)
const customIconDialogIsOpen = ref(false)
const oneButtonDialogIsOpen = ref(false)
const twoButtonDialogIsOpen = ref(false)
const threeButtonDialogIsOpen = ref(false)
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Alert Dialog</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A modal that interrupts to confirm an action. Centered icon, then title, message, and a full-width footer where every button is flex:1.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <AlertDialog v-model:open="defaultDialogIsOpen">
          <AlertDialogTrigger as-child>
            <Button variant="secondary">Confirm action</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogIcon />
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>This will apply your changes across all devices.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction @click="defaultDialogIsOpen = false">Continue</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Destructive -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Destructive</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <AlertDialog v-model:open="destructiveDialogIsOpen">
          <AlertDialogTrigger as-child>
            <Button variant="secondary">Delete file…</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogIcon />
              <AlertDialogTitle>Delete this file?</AlertDialogTitle>
              <AlertDialogDescription>This moves the item to Trash. You can restore it for 30 days.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" @click="destructiveDialogIsOpen = false">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Custom icon -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Custom icon</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <AlertDialog v-model:open="customIconDialogIsOpen">
          <AlertDialogTrigger as-child>
            <Button variant="secondary">Create item…</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogIcon>
                <Plus class="size-6" />
              </AlertDialogIcon>
              <AlertDialogTitle>Create item?</AlertDialogTitle>
              <AlertDialogDescription>This will create a new item in the current workspace.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction @click="customIconDialogIsOpen = false">Create</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Footer counts -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Footer counts</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-2.5">

          <AlertDialog v-model:open="oneButtonDialogIsOpen">
            <AlertDialogTrigger as-child>
              <Button variant="secondary">One button</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogIcon />
                <AlertDialogTitle>Heads up</AlertDialogTitle>
                <AlertDialogDescription>One action fills the whole footer row.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogAction @click="oneButtonDialogIsOpen = false">Got it</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog v-model:open="twoButtonDialogIsOpen">
            <AlertDialogTrigger as-child>
              <Button variant="secondary">Two buttons</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogIcon />
                <AlertDialogTitle>Save changes?</AlertDialogTitle>
                <AlertDialogDescription>Two actions each take half the row.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction @click="twoButtonDialogIsOpen = false">Continue</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog v-model:open="threeButtonDialogIsOpen">
            <AlertDialogTrigger as-child>
              <Button variant="secondary">Three buttons</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogIcon />
                <AlertDialogTitle>Unsaved changes</AlertDialogTitle>
                <AlertDialogDescription>Three actions each take a third of the row.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="secondary" @click="threeButtonDialogIsOpen = false">Discard</AlertDialogAction>
                <AlertDialogAction @click="threeButtonDialogIsOpen = false">Save</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
