<script setup lang="ts">
import "@xterm/xterm/css/xterm.css";
import { Plus, SquareTerminal, X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import {
  Editable,
  EditableArea,
  EditableInput,
  EditablePreview,
} from "workspace-packages/ui/editable";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "workspace-packages/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import {
  nextTick,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  ref,
  shallowReactive,
  watch,
} from "vue";
import type { Directive } from "vue";
import { toast } from "vue-sonner";
import { createDraggable } from "workspace-packages/ui-interactions/draggable";
import type { DraggableEngine } from "workspace-packages/ui-interactions/draggable";
import { useTerminalWidgets } from "@/composables/useTerminalWidgets";
import { closeTerminal, getTerminal, restartTerminal } from "@/services/terminal";
import type { TerminalHandle } from "@/services/terminal";

type TerminalView = {
  container: HTMLElement;
  handle: TerminalHandle | null;
  available: boolean;
  error: string;
  stopWatching?: () => void;
};

const props = defineProps<{ sheetTarget?: HTMLElement | null }>();
const { sheetWidgets, canAddSheetTerminal, addSheetTerminal, initializeSheet, close, rename } =
  useTerminalWidgets(closeTerminal, restartTerminal);
const cheatOpen = ref(false);
const cheatTrigger = ref<HTMLElement | null>(null);
const cheatResizeHandle = ref<HTMLElement | null>(null);
const cheatWidth = ref(640);

const terminalViews = shallowReactive(new Map<number, TerminalView>());
let active = true;

function detachTerminal(id: number): void {
  const view = terminalViews.get(id);

  if (!view) return;

  view.stopWatching?.();
  view.handle?.detach(view.container);
  terminalViews.delete(id);
}

const vTerminal: Directive<HTMLElement, number> = {
  async mounted(container, { value: id }) {
    const view = shallowReactive<TerminalView>({
      container,
      handle: null,
      available: !!window.escodeTerminal,
      error: "",
    });
    terminalViews.set(id, view);

    if (!view.available) return;

    try {
      const handle = await getTerminal(id);

      if (terminalViews.get(id) !== view) return;

      view.handle = handle;

      if (active) handle.attach(container, false);

      view.stopWatching = watch(
        function () {
          return handle.state.phase;
        },
        function (phase) {
          if (phase === "running" && active && sheetWidgets.value.at(-1)?.id === id) handle.focus();
        },
        { immediate: true },
      );
    } catch (reason) {
      if (terminalViews.get(id) === view) {
        view.error = reason instanceof Error ? reason.message : "Unable to open the terminal.";
      }
    }
  },
  beforeUnmount(container, { value: id }) {
    if (terminalViews.get(id)?.container === container) detachTerminal(id);
  },
};

function terminalPhase(id: number): TerminalHandle["state"]["phase"] {
  return terminalViews.get(id)?.handle?.state.phase ?? "starting";
}

function terminalMessage(id: number): string {
  const view = terminalViews.get(id);

  return view?.error || view?.handle?.state.message || "";
}

function terminalHasError(id: number): boolean {
  return !!terminalViews.get(id)?.error || terminalPhase(id) === "error";
}

onActivated(function () {
  active = true;
  terminalViews.forEach(function (view, id) {
    view.handle?.attach(view.container, false);

    if (sheetWidgets.value.at(-1)?.id === id) view.handle?.focus();
  });
});

onDeactivated(function () {
  active = false;
  terminalViews.forEach(function (view) {
    view.handle?.detach(view.container);
  });
});

onBeforeUnmount(function () {
  active = false;
  terminalViews.forEach(function (_, id) {
    detachTerminal(id);
  });
});

function toggleCheat(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) cheatTrigger.value = event.currentTarget;

  cheatOpen.value = !cheatOpen.value;

  if (cheatOpen.value) initializeSheet();
}

async function addSheetWidget(): Promise<void> {
  if (addSheetTerminal() === null) return;

  await nextTick();
  props.sheetTarget
    ?.querySelector('[data-slot="sheet-content"]')
    ?.lastElementChild?.scrollIntoView({ block: "nearest" });
}

function onCheatCloseAutoFocus(event: Event): void {
  event.preventDefault();
  cheatTrigger.value?.focus();
}

watch(
  [
    cheatResizeHandle,
    cheatOpen,
    function () {
      return props.sheetTarget;
    },
  ],
  function ([handle, open, target], _, onCleanup) {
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
      const nextWidth =
        panel!.getBoundingClientRect().width + (event.key === "ArrowLeft" ? step : -step);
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
  },
  { flush: "post" },
);

async function closeWidget(id: number): Promise<void> {
  try {
    await close(id);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Unable to close terminal.");
  }
}
</script>

<template>

  <!-- Terminals -->
  <Tooltip :delay-duration="500">
    <TooltipTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        @click="toggleCheat">
        <SquareTerminal />
        <span class="sr-only">Terminals</span>
      </Button>
    </TooltipTrigger>

    <TooltipContent side="left">Terminals</TooltipContent>
  </Tooltip>

  <!-- Terminals -->
  <Sheet
    v-if="props.sheetTarget"
    v-model:open="cheatOpen"
    :modal="false"
    :portal-to="props.sheetTarget">
    <SheetContent
      side="right"
      :show-close-button="false"
      class="pointer-events-auto bg-popover min-h-0 max-w-full gap-2 overflow-y-auto overscroll-contain sm:max-w-none top-2 bottom-6 right-2 h-auto rounded-2xl border border-border"
      :style="{ width: `min(${cheatWidth}px, calc(100% - 1rem))` }"
      @interact-outside.prevent
      @open-auto-focus.prevent
      @close-auto-focus="onCheatCloseAutoFocus">
      <SheetHeader class="sr-only">
        <SheetTitle>Terminals</SheetTitle>
      </SheetHeader>

      <div
        v-for="(widget, index) in sheetWidgets"
        :key="widget.id"
        class="flex min-h-48 min-w-0 flex-1 flex-col overflow-hidden">

        <!-- Terminal Header -->
        <header
          :class="[
            'flex shrink-0 items-center gap-2 border-b border-border h-header-height px-2',
            { 'border-t': index > 0 },
          ]">

          <!-- Rename terminal -->
          <Editable
            :model-value="widget.name"
            :disabled="widget.closing"
            select-on-focus
            class="min-w-0 flex-1"
            @update:model-value="rename(widget.id, $event)">
            <EditableArea>
              <EditablePreview as="h2" size="sm" class="truncate text-xs font-medium" />
              <EditableInput size="sm" class="text-xs font-medium" @keydown.esc.stop />
            </EditableArea>
          </Editable>

          <!-- Close terminal -->
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :disabled="widget.closing"
            @click="closeWidget(widget.id)">
            <X />
            <span class="sr-only">Close terminal</span>
          </Button>
        </header>

        <div
          class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-0 text-foreground">
          <div v-terminal="widget.id" class="min-h-0 min-w-0 flex-1 text-foreground" />

          <p
            v-if="terminalMessage(widget.id)"
            :class="[
              'shrink-0 pt-2 text-xs break-words',
              terminalHasError(widget.id) ? 'text-destructive' : 'text-foreground-muted',
            ]"
            :role="terminalHasError(widget.id) ? 'alert' : 'status'">
            {{ terminalMessage(widget.id) }}
          </p>

          <div
            v-if="
              terminalViews.get(widget.id)?.available === false ||
              (!terminalMessage(widget.id) &&
                ['starting', 'closing'].includes(terminalPhase(widget.id)))
            "
            class="absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-foreground-muted"
            role="status">
            <span v-if="terminalViews.get(widget.id)?.available === false">Open Escode in the desktop app to use the terminal.</span
            >
            <span v-else>{{
              terminalPhase(widget.id) === "closing" ? "Closing terminal…" : "Starting terminal…"
            }}</span>
          </div>
        </div>
      </div>

      <div class="p-2">

        <!-- Add terminal -->
        <Button
          v-if="canAddSheetTerminal"
          type="button"
          variant="ghost"
          size="default"
          class="w-full shrink-0"
          @click="addSheetWidget">
          <Plus />
          <span class="sr-only">Add terminal</span>
        </Button>
      </div>
    </SheetContent>
  </Sheet>
</template>

<style scoped>
:deep(.xterm) {
  padding-left: 14px !important;
}

:deep(.xterm .xterm-scrollable-element) {
  margin-left: -16px;
  padding-left: 16px;
  padding-top: 16px;
  padding-bottom: 16px;
}

/* xterm's viewport sits behind the transparent terminal screen. */
:deep(.xterm .xterm-viewport) {
  background-color: transparent;
}

:deep(.xterm .xterm-scrollable-element > .scrollbar.vertical > .slider) {
  box-sizing: border-box;
  border: 4px solid transparent;
  border-radius: 9999px;
  background: color-mix(in oklab, var(--foreground) 14%, transparent);
  background-clip: padding-box;
}

:deep(.xterm .xterm-scrollable-element > .scrollbar.vertical > .slider:hover),
:deep(.xterm .xterm-scrollable-element > .scrollbar.vertical > .slider.active) {
  background-color: color-mix(in oklab, var(--foreground) 22%, transparent);
}
</style>
