<script setup lang="ts">
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from 'workspace-packages/ui/navigation-menu'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const components = [
  {title: 'Alert Dialog', description: 'A modal dialog that interrupts with an important message.'},
  {title: 'Hover Card', description: 'Preview content available behind a link on hover.'},
  {title: 'Progress', description: 'Displays an indicator showing task completion.'},
  {title: 'Tabs', description: 'Layered sections of content shown one at a time.'},
]
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Navigation Menu</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A collection of links with rich dropdown panels — for site headers and primary navigation.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <NavigationMenu>
          <NavigationMenuList>

            <NavigationMenuItem>
              <NavigationMenuLink href="#" class="px-3 py-2 font-medium">
                Documentation
              </NavigationMenuLink>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <NavigationMenuTrigger>Getting started</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div class="grid w-[24rem] gap-4 p-4">
                  <NavigationMenuLink href="#">
                    <div class="font-medium text-foreground">Introduction</div>
                    <div class="text-foreground-muted">Re-usable components built with Reka UI and Tailwind.</div>
                  </NavigationMenuLink>
                  <NavigationMenuLink href="#">
                    <div class="font-medium text-foreground">Installation</div>
                    <div class="text-foreground-muted">How to install dependencies and structure your app.</div>
                  </NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <NavigationMenuTrigger>Components</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div class="grid w-120 grid-cols-2 gap-4 p-4">
                  <NavigationMenuLink v-for="c in components" :key="c.title" href="#">
                    <div class="font-medium text-foreground">{{ c.title }}</div>
                    <div class="text-foreground-muted">{{ c.description }}</div>
                  </NavigationMenuLink>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>

          </NavigationMenuList>
        </NavigationMenu>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
