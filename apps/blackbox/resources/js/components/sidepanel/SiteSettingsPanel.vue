<script setup lang="ts">
import SiteSettings from '@components/sidepanel/SiteSettings.vue'
import {useSiteSettings} from '@composables/useSiteSettings'
import {ref} from 'vue'
import {OverflowGroup} from 'workspace-packages/ui/overflow-group'
import {Separator} from 'workspace-packages/ui/separator'
import {
  SidepanelContent,
  SidepanelHeader,
  SidepanelMain,
  SidepanelMenu,
  SidepanelSection,
  SidepanelSectionContent,
  SidepanelSectionHeader,
  SidepanelSectionTitle,
  SidepanelTitle,
} from '@components/sidepanel'

// region --- Display settings -----------------------------------------------------------------------------------------
const props = defineProps<{site: Parameters<typeof useSiteSettings>[0]; title: string}>()
const displaySettings = useSiteSettings(props.site)
// endregion

// region --- General menu --------------------------------------------------------------------------------------------
const selectedMenu = ref('general')
const menuItems = [
  {value: 'general', label: 'General'},
]
// endregion
</script>

<template>
  <SidepanelMain>
    <SidepanelHeader>
      <SidepanelTitle>{{ title }}</SidepanelTitle>
    </SidepanelHeader>

    <SidepanelMenu :aria-label="title + ' menu'">
      <OverflowGroup v-model="selectedMenu" :items="menuItems" :label="title + ' menu'" :more-label="'More ' + title + ' menu items'"/>
    </SidepanelMenu>

    <SidepanelContent>
      <SidepanelSection v-if="selectedMenu === 'general'">
        <SidepanelSectionHeader>
          <SidepanelSectionTitle>Settings</SidepanelSectionTitle>
        </SidepanelSectionHeader>

        <SidepanelSectionContent>
          <SiteSettings :rows="displaySettings"/>
          <slot/>
        </SidepanelSectionContent>
      </SidepanelSection>

      <Separator/>
    </SidepanelContent>
  </SidepanelMain>
</template>
