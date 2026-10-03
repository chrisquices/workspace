<script setup lang="ts">
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@components/sheet'
import { Button } from '@components/button'
import { Input } from '@components/input'
import { Label } from '@components/label'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const sides = ['right', 'left', 'top', 'bottom'] as const
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Sheet</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A panel that slides in from a screen edge — for forms, filters, and secondary navigation.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Edit profile (right) -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Edit profile (right)</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Sheet>
          <SheetTrigger as-child>
            <Button variant="secondary">Open sheet</Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Edit profile</SheetTitle>
              <SheetDescription>
                Make changes to your profile here. Click save when you're done.
              </SheetDescription>
            </SheetHeader>
            <div class="flex flex-col gap-4 px-4">
              <div class="flex flex-col gap-4">
                <Label for="name">Name</Label>
                <Input id="name" default-value="Ada Lovelace" />
              </div>
              <div class="flex flex-col gap-4">
                <Label for="username">Username</Label>
                <Input id="username" default-value="@ada" />
              </div>
            </div>
            <SheetFooter>
              <Button>Save changes</Button>
              <SheetClose as-child>
                <Button variant="secondary">Cancel</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Sides -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Sides</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap gap-2">
          <Sheet v-for="side in sides" :key="side">
            <SheetTrigger as-child>
              <Button variant="secondary" class="capitalize">{{ side }}</Button>
            </SheetTrigger>
            <SheetContent :side="side">
              <SheetHeader>
                <SheetTitle class="capitalize">{{ side }} sheet</SheetTitle>
                <SheetDescription>
                  This panel slides in from the {{ side }} edge of the screen.
                </SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
