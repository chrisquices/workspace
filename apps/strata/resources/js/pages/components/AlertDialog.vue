<script setup lang="ts">
import { ref } from 'vue'
import { Plus } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogIcon, AlertDialogTitle } from 'workspace-packages/ui/alert-dialog'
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

        <!-- Confirm action -->
        <Button @click="defaultDialogIsOpen = true" variant="secondary">
          Confirm action
        </Button>

        <!-- Are you sure? -->
        <AlertDialog
          v-model:open="defaultDialogIsOpen">
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogIcon />
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>This will apply your changes across all devices.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

              <!-- Cancel -->
              <AlertDialogCancel>Cancel</AlertDialogCancel>

              <!-- Continue -->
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

        <!-- Delete file… -->
        <Button @click="destructiveDialogIsOpen = true" variant="secondary">
          Delete file…
        </Button>

        <!-- Delete this file? -->
        <AlertDialog
          v-model:open="destructiveDialogIsOpen">
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogIcon />
              <AlertDialogTitle>Delete this file?</AlertDialogTitle>
              <AlertDialogDescription>This moves the item to Trash. You can restore it for 30 days.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

              <!-- Cancel -->
              <AlertDialogCancel>Cancel</AlertDialogCancel>

              <!-- Delete -->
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

        <!-- Create item… -->
        <Button @click="customIconDialogIsOpen = true" variant="secondary">
          Create item…
        </Button>

        <!-- Create item? -->
        <AlertDialog
          v-model:open="customIconDialogIsOpen">
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogIcon>
                <Plus class="size-6" />
              </AlertDialogIcon>
              <AlertDialogTitle>Create item?</AlertDialogTitle>
              <AlertDialogDescription>This will create a new item in the current workspace.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

              <!-- Cancel -->
              <AlertDialogCancel>Cancel</AlertDialogCancel>

              <!-- Create -->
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

          <!-- One button -->
          <Button @click="oneButtonDialogIsOpen = true" variant="secondary">
            One button
          </Button>

          <!-- Heads up -->
          <AlertDialog
            v-model:open="oneButtonDialogIsOpen">
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogIcon />
                <AlertDialogTitle>Heads up</AlertDialogTitle>
                <AlertDialogDescription>One action fills the whole footer row.</AlertDialogDescription>
              </AlertDialogHeader>

              <AlertDialogFooter>

                <!-- Got it -->
                <AlertDialogAction @click="oneButtonDialogIsOpen = false">Got it</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <!-- Two buttons -->
          <Button @click="twoButtonDialogIsOpen = true" variant="secondary">
            Two buttons
          </Button>

          <!-- Save changes? -->
          <AlertDialog
            v-model:open="twoButtonDialogIsOpen">
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogIcon />
                <AlertDialogTitle>Save changes?</AlertDialogTitle>
                <AlertDialogDescription>Two actions each take half the row.</AlertDialogDescription>
              </AlertDialogHeader>

              <AlertDialogFooter>

                <!-- Cancel -->
                <AlertDialogCancel>Cancel</AlertDialogCancel>

                <!-- Continue -->
                <AlertDialogAction @click="twoButtonDialogIsOpen = false">Continue</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <!-- Three buttons -->
          <Button @click="threeButtonDialogIsOpen = true" variant="secondary">
            Three buttons
          </Button>

          <!-- Unsaved changes -->
          <AlertDialog
            v-model:open="threeButtonDialogIsOpen">
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogIcon />
                <AlertDialogTitle>Unsaved changes</AlertDialogTitle>
                <AlertDialogDescription>Three actions each take a third of the row.</AlertDialogDescription>
              </AlertDialogHeader>

              <AlertDialogFooter>

                <!-- Cancel -->
                <AlertDialogCancel>Cancel</AlertDialogCancel>

                <!-- Discard -->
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
