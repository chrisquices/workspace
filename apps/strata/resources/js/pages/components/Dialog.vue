<script setup lang="ts">
import { Button } from 'workspace-packages/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from 'workspace-packages/ui/dialog'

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
        <Dialog>
          <DialogTrigger as-child>
            <Button variant="secondary">Open dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Dialog title</DialogTitle>
            </DialogHeader>
            <div class="flex flex-col gap-4 text-sm text-foreground-muted">
              <p>Make changes to your workspace here. Click save when you're done.</p>
            </div>
            <DialogFooter>
              <DialogClose as-child>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <DialogClose as-child>
                <Button variant="primary">Save</Button>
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
        <Dialog>
          <DialogTrigger as-child>
            <Button variant="secondary">Edit profile</Button>
          </DialogTrigger>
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
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <DialogClose as-child>
                <Button variant="primary">Save changes</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
