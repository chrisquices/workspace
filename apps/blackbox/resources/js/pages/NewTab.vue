<script setup lang="ts">
import {ref, onMounted, onUnmounted, defineAsyncComponent} from 'vue'
import {NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuList} from 'workspace-packages/ui/navigation-menu'
import Feed from '@pages/Feed.vue'

const ComfyUI = defineAsyncComponent(() => import('@pages/ComfyUI.vue'))
const pages = ['Feed', 'ComfyUI']
const current = ref('Feed')

function readLocation() {
  current.value = location.hash === '#comfyui' ? 'ComfyUI' : 'Feed'
  document.title = 'Blackbox · ' + current.value
}

readLocation()
onMounted(() => window.addEventListener('hashchange', readLocation))
onUnmounted(() => window.removeEventListener('hashchange', readLocation))
</script>

<template>
  <header class="border-b border-border bg-background text-foreground">
    <div class="mx-auto flex max-w-7xl items-center gap-6 px-5 py-2 sm:px-10">
      <span class="text-sm font-semibold">Blackbox</span>
      <NavigationMenu aria-label="New tab navigation">
        <NavigationMenuList>
          <NavigationMenuItem v-for="page in pages" :key="page">
            <NavigationMenuLink :href="'#' + page.toLowerCase()" :active="current === page" :aria-current="current === page ? 'page' : undefined">{{ page }}</NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  </header>
  <KeepAlive>
    <ComfyUI v-if="current === 'ComfyUI'"/>
  </KeepAlive>
  <Feed v-if="current === 'Feed'"/>
</template>
