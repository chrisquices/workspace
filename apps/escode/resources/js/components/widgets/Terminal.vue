<script setup lang="ts">
import {Plus, SquareTerminal, X} from "@lucide/vue";
import {Button} from "workspace-packages/ui/button";
import {Editable, EditableArea, EditableInput, EditablePreview} from "workspace-packages/ui/editable";
import {Sheet, SheetContent} from "workspace-packages/ui/sheet";
import {Tooltip, TooltipContent, TooltipTrigger} from "workspace-packages/ui/tooltip";
import {computed, nextTick, ref, watch} from "vue";
import {toast} from "vue-sonner";
import {createDraggable} from "workspace-packages/ui-interactions/draggable";
import type {DraggableEngine} from "workspace-packages/ui-interactions/draggable";
import TerminalSurface from "@/components/TerminalSurface.vue";
import {useTerminalWidgets} from "@/composables/useTerminalWidgets";
import {closeTerminal} from "@/services/terminal";

const props = defineProps<{ sheetTarget?: HTMLElement | null }>();
const {
  sheetWidgets,
  canAddSheetTerminal,
  addSheetTerminal,
  initializeSheet,
  close,
  rename
} = useTerminalWidgets(closeTerminal);
const sheetOpen = ref(false);

// Keep the sheet open during development while testing its layout.
const keepSheetOpen = import.meta.env.DEV;
const cheatOpen = computed({
  get() {
    return keepSheetOpen || sheetOpen.value;
  },
  set(open: boolean) {
    sheetOpen.value = open;
  },
});

if (keepSheetOpen) initializeSheet();

const cheatTrigger = ref<HTMLElement | null>(null);
const cheatResizeHandle = ref<HTMLElement | null>(null);
const cheatWidth = ref(640);

function toggleCheat(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) cheatTrigger.value = event.currentTarget;

  cheatOpen.value = !cheatOpen.value;

  if (cheatOpen.value) initializeSheet();
}

async function addSheetWidget(): Promise<void> {
  if (addSheetTerminal() === null) return;

  await nextTick();
  props.sheetTarget?.querySelector('[data-slot="sheet-content"]')?.lastElementChild?.scrollIntoView({block: "nearest"});
}

function onCheatCloseAutoFocus(event: Event): void {
  event.preventDefault();
  cheatTrigger.value?.focus();
}

watch([cheatResizeHandle, cheatOpen, function () {
  return props.sheetTarget;
}], function ([handle, open, target], _, onCleanup) {
  const panel = handle?.closest<HTMLElement>('[data-slot="sheet-content"]');

  if (!handle || !panel || !open || !target) return;

  let resize: DraggableEngine | undefined;

  function createResize(): void {
    resize?.destroy();
    resize = createDraggable(panel!, {
      handle: handle,
      bounds: target!,
      resizable: true,
      resizeHandles: ["w"],
      minWidth: Math.min(320, target!.clientWidth),
      onChange: function (state) {

        // The sheet's right anchor supplies its position; only apply the width.
        if (state.resizing) cheatWidth.value = state.width;
      },
    });
  }

  function onResizeKeydown(event: KeyboardEvent): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    const available = target!.clientWidth;
    const step = event.shiftKey ? 64 : 16;
    const nextWidth = panel!.getBoundingClientRect().width + (event.key === "ArrowLeft" ? step : -step);
    cheatWidth.value = Math.min(available, Math.max(Math.min(320, available), nextWidth));
    resize?.setSize(cheatWidth.value, panel!.getBoundingClientRect().height);
  }

  createResize();
  const observer = new ResizeObserver(createResize);
  observer.observe(target);
  handle.addEventListener("keydown", onResizeKeydown);

  onCleanup(function () {
    observer.disconnect();
    resize?.destroy();
    handle.removeEventListener("keydown", onResizeKeydown);
  });
}, {flush: "post"});

async function closeWidget(id: number): Promise<void> {
  try {
    await close(id);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Unable to close terminal.");
  }
}

</script>

<template>

  <!-- Terminal Trigger -->
  <Tooltip :delay-duration="500">
    <TooltipTrigger as-child>
      <Button
          type="button"
          variant="ghost"
          size="icon"
          @click="toggleCheat">
        <SquareTerminal/>
        <span class="sr-only">Terminals</span>
      </Button>
    </TooltipTrigger>

    <TooltipContent side="left">Terminals</TooltipContent>
  </Tooltip>

  <!-- Terminals -->
  <Sheet v-if="props.sheetTarget" v-model:open="cheatOpen" :modal="false" :portal-to="props.sheetTarget">
    <SheetContent
        side="right"
        :show-close-button="false"
        class="pointer-events-auto bg-popover min-h-0 max-w-full gap-2 overflow-y-auto overscroll-contain sm:max-w-none top-2 bottom-4 right-2 h-auto rounded-2xl border border-border"
        :style="{ width: `min(${cheatWidth}px, calc(100% - 1rem))` }"
        @interact-outside.prevent
        @open-auto-focus.prevent
        @close-auto-focus="onCheatCloseAutoFocus">

      <section v-for="widget in sheetWidgets" :key="widget.id" class="flex min-h-48 min-w-0 flex-1 flex-col overflow-hidden">

        <!-- Terminal Header -->
        <header class="flex shrink-0 items-center gap-2 border-b border-border h-header-height px-2">

          <!-- Rename terminal -->
          <Editable
              :model-value="widget.name"
              :disabled="widget.closing"
              select-on-focus
              class="min-w-0 flex-1 "
              @update:model-value="rename(widget.id, $event)">
            <EditableArea>
              <EditablePreview as="h2" class="truncate text-xs font-medium"/>
              <EditableInput class="text-xs font-medium" @keydown.esc.stop/>
            </EditableArea>
          </Editable>

          <!-- Close terminal -->
          <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :disabled="widget.closing"
              @click="closeWidget(widget.id)">
            <X/>
            <span class="sr-only">Close terminal</span>
          </Button>
        </header>
        <TerminalSurface :window-id="widget.id" :preview="false" :autofocus="widget.id === sheetWidgets.at(-1)?.id"/>
      </section>

      <!-- Add terminal -->
      <Button
          v-if="canAddSheetTerminal"
          type="button"
          variant="outline"
          size="default"
          class="w-full shrink-0"
          @click="addSheetWidget">
        <Plus/>
        <span class="sr-only">Add terminal</span>
      </Button>

    </SheetContent>
  </Sheet>
</template>
