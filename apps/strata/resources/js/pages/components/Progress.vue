<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { Progress } from 'workspace-packages/ui/progress'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const animated = ref(13)
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(() => {
    animated.value = animated.value >= 100 ? 0 : animated.value + 20
  }, 1200)
})
onUnmounted(() => clearInterval(timer))
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Progress</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A horizontal bar that communicates completion of a task or ongoing operation.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Values -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Values</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <Progress :model-value="0" />
          <Progress :model-value="33" />
          <Progress :model-value="66" />
          <Progress :model-value="100" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Animated -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Animated</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <Progress :model-value="animated" />
          <span class="text-xs text-foreground-muted tabular-nums">{{ animated }}%</span>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
