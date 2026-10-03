<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { Progress } from '@components/progress'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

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
