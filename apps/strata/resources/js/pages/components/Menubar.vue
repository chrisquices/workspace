<script setup lang="ts">
import { ref } from 'vue'
import { Menubar, MenubarCheckboxItem, MenubarContent, MenubarItem, MenubarLabel, MenubarMenu, MenubarRadioGroup, MenubarRadioItem, MenubarSeparator, MenubarShortcut, MenubarSub, MenubarSubContent, MenubarSubTrigger, MenubarTrigger } from 'workspace-packages/ui/menubar'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const showBookmarks = ref(true)
const showFullUrls = ref(false)
const profile = ref('benoit')
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Menubar</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A desktop-style menu bar — persistent top-level menus with items, shortcuts, submenus, and toggles.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Menubar>

          <!-- File -->
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>

            <MenubarContent>
              <MenubarItem>
                New Tab <MenubarShortcut>⌘T</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                New Window <MenubarShortcut>⌘N</MenubarShortcut>
              </MenubarItem>

              <!-- New Incognito Window -->
              <MenubarItem disabled>New Incognito Window</MenubarItem>

              <!-- Separator -->
              <MenubarSeparator />
              <MenubarSub>
                <MenubarSubTrigger>Share</MenubarSubTrigger>
                <MenubarSubContent>

                  <!-- Email link -->
                  <MenubarItem>Email link</MenubarItem>

                  <!-- Messages -->
                  <MenubarItem>Messages</MenubarItem>

                  <!-- Notes -->
                  <MenubarItem>Notes</MenubarItem>
                </MenubarSubContent>
              </MenubarSub>

              <!-- Separator -->
              <MenubarSeparator />
              <MenubarItem>
                Print… <MenubarShortcut>⌘P</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          <!-- Edit -->
          <MenubarMenu>
            <MenubarTrigger>Edit</MenubarTrigger>

            <MenubarContent>
              <MenubarItem>
                Undo <MenubarShortcut>⌘Z</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                Redo <MenubarShortcut>⇧⌘Z</MenubarShortcut>
              </MenubarItem>

              <!-- Separator -->
              <MenubarSeparator />

              <!-- Delete -->
              <MenubarItem variant="destructive">Delete</MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          <!-- View -->
          <MenubarMenu>
            <MenubarTrigger>View</MenubarTrigger>

            <MenubarContent>
              <MenubarCheckboxItem v-model="showBookmarks">
                Always Show Bookmarks Bar
              </MenubarCheckboxItem>
              <MenubarCheckboxItem v-model="showFullUrls">
                Always Show Full URLs
              </MenubarCheckboxItem>

              <!-- Separator -->
              <MenubarSeparator />
              <MenubarItem>
                Reload <MenubarShortcut>⌘R</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          <!-- Profiles -->
          <MenubarMenu>
            <MenubarTrigger>Profiles</MenubarTrigger>

            <MenubarContent>

              <!-- Label -->
              <MenubarLabel>Accounts</MenubarLabel>
              <MenubarRadioGroup v-model="profile">
                <MenubarRadioItem value="benoit">Benoit</MenubarRadioItem>
                <MenubarRadioItem value="pedro">Pedro</MenubarRadioItem>
                <MenubarRadioItem value="rick">Rick</MenubarRadioItem>
              </MenubarRadioGroup>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
