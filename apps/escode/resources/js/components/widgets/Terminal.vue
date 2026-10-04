<script setup lang="ts">
import { Pencil, Plus, SquareTerminal, X } from "@lucide/vue";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "workspace-packages/ui/context-menu";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldLabel } from "workspace-packages/ui/field";
import { Input } from "workspace-packages/ui/input";
import { Popover, PopoverAnchor, PopoverContent, PopoverTitle } from "workspace-packages/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "workspace-packages/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { nextTick, ref, shallowReactive, watch } from "vue";
import type { ComponentPublicInstance } from "vue";
import { toast } from "vue-sonner";
import TerminalSurface from "@/components/TerminalSurface.vue";
import { useTerminalWidgets } from "@/composables/useTerminalWidgets";
import { closeTerminal, getTerminal } from "@/services/terminal";

const props = defineProps<{ sheetTarget?: HTMLElement | null }>();
const { state, add, toggle, setOpen, close, rename } = useTerminalWidgets(closeTerminal);
const renameOpen = ref(false);
const cheatOpen = ref(false);
const cheatTrigger = ref<HTMLElement | null>(null);
const renameId = ref<number | null>(null);
const renameName = ref("Terminal");
const anchors = shallowReactive(new Map<number, HTMLElement>());
const width = "min(40rem, calc(100vw - var(--sidebar-width-compact) - 2rem))";

function toggleCheat(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) cheatTrigger.value = event.currentTarget;

  cheatOpen.value = !cheatOpen.value;
}

function onCheatCloseAutoFocus(event: Event): void {
  event.preventDefault();
  cheatTrigger.value?.focus();
}

function anchorRef(id: number) {
  return function (element: Element | ComponentPublicInstance | null): void {
    const button = element instanceof HTMLElement ? element.querySelector("button") : null;

    if (button) anchors.set(id, button);
    else anchors.delete(id);
  };
}

async function addWidget(): Promise<void> {
  const id = add();
  await nextTick();
  anchors.get(id)?.scrollIntoView({ block: "nearest" });
}

async function closeWidget(id: number): Promise<void> {
  try {
    await close(id);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Unable to close terminal.");
  }
}

async function renameWidget(id: number): Promise<void> {
  const widget = state.widgets.find(function (item) {
    return item.id === id;
  });

  if (!widget || widget.closing) return;

  renameId.value = id;
  renameName.value = widget.name;
  setOpen(id, false);
  await nextTick();
  renameOpen.value = true;
}

function selectName(event: FocusEvent): void {
  if (event.target instanceof HTMLInputElement) event.target.select();
}

function cancelRename(): void {
  renameOpen.value = false;
}

function saveName(): void {
  if (renameId.value === null || !rename(renameId.value, renameName.value)) return;

  renameOpen.value = false;
}

function hideWidget(id: number): void {
  if (state.activeId !== id) return;

  setOpen(id, false);
  anchors.get(id)?.focus();
}

function onInteractOutside(id: number, event: CustomEvent<{ originalEvent: Event }>): void {
  const target = event.detail.originalEvent.target;

  if (target instanceof Node && anchors.get(id)?.contains(target)) event.preventDefault();
}

watch(function () {
  return state.activeId;
}, async function (id) {
  if (id === null) return;

  await nextTick();

  if (!window.escodeTerminal) return;

  try {
    const terminal = await getTerminal(id);

    if (state.activeId === id) terminal.focus();
  } catch {

    // TerminalSurface displays connection errors.
  }
}, { immediate: true });
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col items-center gap-1">

    <!-- Add Terminal -->
    <Tooltip>
      <TooltipTrigger as-child>

        <!-- Add Terminal -->
        <Button
          type="button"
          variant="ghost"
          size="icon"
          @click="addWidget">
          <Plus />
          <span class="sr-only">Add Terminal</span>
        </Button>
      </TooltipTrigger>

      <TooltipContent side="left">Add Terminal</TooltipContent>
    </Tooltip>

    <!-- Cheat -->
    <Button
      type="button"
      variant="ghost"
      size="xs"
      @click="toggleCheat">
      Cheat
    </Button>

    <TransitionGroup name="terminal-widget" tag="div" class="flex min-h-0 w-full flex-col items-center gap-1 overflow-x-hidden overflow-y-auto">
      <div v-for="widget in state.widgets" :key="widget.id" :ref="anchorRef(widget.id)" class="shrink-0">

        <!-- Terminal actions -->
        <ContextMenu :modal="false">
          <ContextMenuTrigger as-child>
            <span class="inline-flex">

              <!-- Terminal -->
              <Tooltip>
                <TooltipTrigger as-child>

                  <!-- Terminal -->
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    :class="[state.activeId === widget.id ? 'bg-secondary' : '']"
                    :disabled="widget.closing"
                    @click="toggle(widget.id)">
                    <SquareTerminal />
                    <span class="sr-only">{{ widget.name }}</span>
                  </Button>
                </TooltipTrigger>

                <TooltipContent side="left">{{ widget.name }}</TooltipContent>
              </Tooltip>
            </span>
          </ContextMenuTrigger>

          <ContextMenuContent>

            <!-- Label -->
            <ContextMenuLabel>
              <SquareTerminal />
              <span class="truncate">{{ widget.name }}</span>
            </ContextMenuLabel>

            <!-- Separator -->
            <ContextMenuSeparator />

            <!-- Rename -->
            <ContextMenuItem :disabled="widget.closing" @select="renameWidget(widget.id)">
              <Pencil />
              Rename
            </ContextMenuItem>

            <!-- Close -->
            <ContextMenuItem :disabled="widget.closing" @select="closeWidget(widget.id)">
              <X />
              Close
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>

        <!-- Persistent terminal widget -->
        <Popover :open="state.activeId === widget.id" @update:open="setOpen(widget.id, $event)" :modal="false">
          <PopoverAnchor as-child :reference="anchors.get(widget.id)">
            <span class="hidden" />
          </PopoverAnchor>
        
          <PopoverContent
            side="left"
            align="start"
            :side-offset="8"
            :collision-padding="8"
            :style="{ width: width }"
            @interact-outside="onInteractOutside(widget.id, $event)"
            @escape-key-down="hideWidget(widget.id)"
            @open-auto-focus.prevent>
            <div class="flex h-[min(24rem,calc(100vh-10rem))] min-h-0 flex-col">
              <div class="flex shrink-0 items-center justify-between gap-2">
                <PopoverTitle>{{ widget.name }}</PopoverTitle>
        
                <!-- Hide terminal -->
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  @click="hideWidget(widget.id)">
                  <X />
                  <span class="sr-only">Hide terminal</span>
                </Button>
              </div>
              <TerminalSurface :window-id="widget.id" :preview="false" autofocus />
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </TransitionGroup>

  </div>

  <!-- Rename terminal -->
  <Dialog
    v-model:open="renameOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Rename terminal</DialogTitle>
        <DialogDescription>Choose a name for this terminal.</DialogDescription>
      </DialogHeader>

      <div>

        <!-- Name -->
        <Field orientation="vertical" :data-invalid="false">
          <FieldLabel for="terminal-name">Name</FieldLabel>
          <FieldContent>

            <!-- Terminal name -->
            <Input
              id="terminal-name"
              type="text"
              v-model="renameName"
              required
              autofocus
              autocomplete="off"
              @focus="selectName"
              @keydown.enter.prevent="saveName" />
          </FieldContent>
        </Field>
      </div>

      <DialogFooter>

        <!-- Cancel -->
        <Button
          type="button"
          variant="ghost"
          size="default"
          @click="cancelRename">
          Cancel
        </Button>

        <!-- Save -->
        <Button
          type="button"
          variant="primary"
          size="default"
          :disabled="!renameName.trim()"
          @click="saveName">
          Save
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <!-- Cheat -->
  <Sheet v-if="props.sheetTarget" v-model:open="cheatOpen" :modal="false" :portal-to="props.sheetTarget">
    <SheetContent
      side="right"
      :show-close-button="false"
      class="pointer-events-auto"
      @interact-outside.prevent
      @close-auto-focus="onCheatCloseAutoFocus">



      
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.terminal-widget-enter-active,
.terminal-widget-leave-active {
  transition: opacity 180ms ease;
}

.terminal-widget-enter-from,
.terminal-widget-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .terminal-widget-enter-active,
  .terminal-widget-leave-active {
    transition: none;
  }
}
</style>
