<script setup lang="ts">
import { X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTitle,
} from "workspace-packages/ui/popover";
import { nextTick, ref, watch } from "vue";
import TerminalSurface from "@/components/TerminalSurface.vue";
import { getTerminal } from "@/services/terminal";

const props = defineProps<{ width: string; anchor?: HTMLElement }>();
const open = defineModel<boolean>("open", { default: false });
const initialized = ref(false);

// Workspace terminals use positive IDs; the global widget owns this separate session.
const windowId = -1;

function close(): void {
  if (!open.value) return;

  open.value = false;
  props.anchor?.focus();
}

function onInteractOutside(event: CustomEvent<{ originalEvent: Event }>): void {
  const target = event.detail.originalEvent.target;

  if (target instanceof Node && props.anchor?.contains(target)) event.preventDefault();
}

watch(open, async function (visible) {
  if (!visible) return;

  initialized.value = true;
  await nextTick();

  if (!window.escodeTerminal) return;

  try {
    const terminal = await getTerminal(windowId);

    if (open.value) terminal.focus();
  } catch {

    // TerminalSurface displays connection errors.
  }
}, { immediate: true });
</script>

<template>

  <!-- Persistent terminal widget -->
  <Popover v-model:open="open" :modal="false">
    <PopoverAnchor as-child :reference="props.anchor">
      <span class="hidden" />
    </PopoverAnchor>

    <PopoverContent
      v-if="initialized"
      v-show="open"
      force-mount
      :inert="!open"
      side="left"
      align="start"
      :side-offset="8"
      :collision-padding="8"
      :style="{ width: props.width }"
      @interact-outside="onInteractOutside"
      @escape-key-down="close"
      @open-auto-focus.prevent>
      <div class="flex h-[min(24rem,calc(100vh-10rem))] min-h-0 flex-col">
        <div class="flex shrink-0 items-center justify-between gap-2">
          <PopoverTitle>Terminal</PopoverTitle>

          <!-- Hide terminal -->
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            @click="close">
            <X />
            <span class="sr-only">Hide terminal</span>
          </Button>
        </div>
        <TerminalSurface :window-id="windowId" :preview="false" />
      </div>
    </PopoverContent>
  </Popover>
</template>
