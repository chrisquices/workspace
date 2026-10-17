<script setup lang="ts">
import { ref } from 'vue'
import { CreditCard, Keyboard, LogOut, Settings, User, UserPlus, Users } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from 'workspace-packages/ui/dropdown-menu'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const showStatusBar = ref(true)
const showActivityBar = ref(false)
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Dropdown Menu</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A button-triggered menu — items, shortcuts, checkboxes, a submenu, and a destructive action.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>

            <!-- Open menu -->
            <Button variant="secondary">
              Open menu
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent class="w-56" align="start">

            <!-- Label -->
            <DropdownMenuLabel>
              My Account
            </DropdownMenuLabel>

            <DropdownMenuGroup>
              <DropdownMenuItem>
                <User />
                <span class="flex-1">Profile</span>
                <DropdownMenuShortcut>⇧⌘P</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <CreditCard />
                <span class="flex-1">Billing</span>
                <DropdownMenuShortcut>⌘B</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings />
                <span class="flex-1">Settings</span>
                <DropdownMenuShortcut>⌘S</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Keyboard />
                <span class="flex-1">Keyboard shortcuts</span>
                <DropdownMenuShortcut>⌘K</DropdownMenuShortcut>
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <!-- Separator -->
            <DropdownMenuSeparator />

            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <UserPlus />
                <span class="flex-1">Invite users</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>
                  <Users />
                  <span class="flex-1">Team</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <UserPlus />
                  <span class="flex-1">Email invite</span>
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <!-- Separator -->
            <DropdownMenuSeparator />

            <DropdownMenuItem variant="destructive">
              <LogOut />
              <span class="flex-1">Log out</span>
              <DropdownMenuShortcut>⇧⌘Q</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Checkbox items -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Checkbox items</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>

            <!-- View options -->
            <Button variant="secondary">
              View options
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent class="w-56" align="start">

            <!-- Label -->
            <DropdownMenuLabel>
              Appearance
            </DropdownMenuLabel>

            <!-- Separator -->
            <DropdownMenuSeparator />

            <!-- Status bar -->
            <DropdownMenuCheckboxItem v-model="showStatusBar">
              Status bar
            </DropdownMenuCheckboxItem>

            <!-- Activity bar -->
            <DropdownMenuCheckboxItem v-model="showActivityBar">
              Activity bar
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
