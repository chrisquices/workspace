<script setup lang="ts">
import { ArrowUp, Plus, Search } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const variants = ['primary', 'secondary', 'success', 'warning', 'info', 'destructive', 'outline', 'ghost', 'link', 'input'] as const

</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Button</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Native &lt;button&gt; with a cva variant×size matrix. Behavior is native — reka isn't needed to port it.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Variants -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Variants</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-2.5">
          <Button v-for="v in variants" :key="v" :variant="v">
            {{ v.charAt(0).toUpperCase() + v.slice(1) }}
          </Button>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Sizes -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Sizes</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-2.5">

          <!-- Small -->
          <Button size="sm">
            Small
          </Button>

          <!-- Default -->
          <Button size="default">
            Default
          </Button>

          <!-- Large -->
          <Button size="lg">
            Large
          </Button>
          <Button size="icon-sm">
            <Plus />
          </Button>
          <Button size="icon">
            <Plus />
          </Button>
          <Button size="icon-lg">
            <Plus />
          </Button>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With icon -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With icon</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-2.5">
          <Button>
            <Plus /> New folder
          </Button>
          <Button variant="secondary">
            <ArrowUp /> Send
          </Button>
          <Button size="icon">
            <Search />
          </Button>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- States -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>States</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-2.5">
          <div class="flex flex-wrap items-center gap-2.5">

            <!-- Disabled -->
            <Button disabled>
              Disabled
            </Button>

            <!-- Disabled -->
            <Button variant="secondary" disabled>
              Disabled
            </Button>
          </div>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
