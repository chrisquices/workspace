<script setup lang="ts">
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

// region --- Selected Menu --------------------------------------------------------------------------------------------
const selectedMenu = ref('general')
const whatsappMenuItems = [
  {value: 'general', label: 'General'},
]

// endregion
</script>

<template>
  <SidepanelMain>

    <!-- WhatsApp -->
    <SidepanelHeader>
      <SidepanelTitle>WhatsApp</SidepanelTitle>
    </SidepanelHeader>

    <SidepanelMenu aria-label="WhatsApp menu">
      <OverflowGroup v-model="selectedMenu" :items="whatsappMenuItems" label="WhatsApp menu" more-label="More WhatsApp menu items"/>
    </SidepanelMenu>

    <SidepanelContent>
      <SidepanelSection v-if="selectedMenu === 'general'">

        <!-- Settings -->
        <SidepanelSectionHeader>
          <SidepanelSectionTitle>Settings</SidepanelSectionTitle>
        </SidepanelSectionHeader>

        <SidepanelSectionContent/>
      </SidepanelSection>

      <!-- Separator -->
      <Separator/>

    </SidepanelContent>
  </SidepanelMain>
</template>
