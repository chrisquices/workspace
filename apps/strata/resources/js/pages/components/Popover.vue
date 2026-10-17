<script setup lang="ts">
import { Popover, PopoverContent, PopoverTrigger } from 'workspace-packages/ui/popover'
import { Button } from 'workspace-packages/ui/button'
import { Input } from 'workspace-packages/ui/input'
import { Label } from 'workspace-packages/ui/label'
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
    <ComponentHeaderTitle>Popover</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Rich floating content anchored to a trigger — for forms, settings, and secondary controls.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Popover>
          <PopoverTrigger as-child>

            <!-- Open dimensions -->
            <Button variant="secondary">
              Open dimensions
            </Button>
          </PopoverTrigger>

          <PopoverContent>
            <div class="flex flex-col gap-4">
              <div class="flex flex-col gap-1">
                <h4 class="text-sm font-medium text-foreground">Dimensions</h4>
                <p class="text-sm text-foreground-muted">Set the dimensions for the layer.</p>
              </div>
              <div class="flex flex-col gap-4">
                <div class="grid grid-cols-3 items-center gap-4">
                  <Label for="width">Width</Label>
                  <Input
                    id="width"
                    default-value="100%"
                    class="col-span-2 h-8" />
                </div>
                <div class="grid grid-cols-3 items-center gap-4">
                  <Label for="height">Height</Label>
                  <Input
                    id="height"
                    default-value="25px"
                    class="col-span-2 h-8" />
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
