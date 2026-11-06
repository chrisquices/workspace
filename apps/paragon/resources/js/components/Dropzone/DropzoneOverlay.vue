<script setup lang="ts">
import {onBeforeUnmount, onMounted} from 'vue';
import {useDropzone} from '@/components/Dropzone/utils';

// region --- Dropzone Overlay -------------------------------------------------------------------------------------------------------------

const {overlayTarget, state} = useDropzone();

onMounted(function () {
  overlayTarget.value = document.body;
});

onBeforeUnmount(function () {
  if (overlayTarget.value === document.body) {
    overlayTarget.value = null;
  }
});

// endregion
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0">
      <div
        v-if="state.draggingOver"
        data-slot="dropzone-overlay"
        class="pointer-events-none fixed inset-3 z-modal flex items-center justify-center rounded-lg border border-dashed border-accent/20 bg-overlay backdrop-blur-xs"
        role="status">
        <div class="w-full max-w-md">
          <slot/>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
