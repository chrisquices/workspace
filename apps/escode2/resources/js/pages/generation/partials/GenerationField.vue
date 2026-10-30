<script setup lang="ts">
import { computed } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Input } from "workspace-packages/ui/input";
import { Label } from "workspace-packages/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import { Slider } from "workspace-packages/ui/slider";
import { Switch } from "workspace-packages/ui/switch";
import type { GenerationField, GenerationValue } from "@/pages/generation/models";

const props = defineProps<{
  field: GenerationField;
  value: GenerationValue;
  aspectRatio?: string;
  orientation?: "portrait" | "landscape";
  quality?: "low" | "med" | "high";
}>();
const emit = defineEmits<{
  change: [value: GenerationValue];
  orientationChange: [value: "portrait" | "landscape"];
  qualityChange: [value: "low" | "med" | "high"];
}>();

const inputId = computed(function () {
  return "generation-" + props.field.id;
});
const numericValue = computed(function () {
  return typeof props.value === "number" ? props.value : Number(props.value) || 0;
});
function ratioParts(value: string): [number, number] {
  const [width, height] = value.split(":").map(Number);

  return [width || 1, height || 1];
}

function ratioIconStyle(value: string): { width: string; height: string } {
  const [width, height] = ratioParts(value);
  const ratio = props.orientation === "landscape" ? height / width : width / height;

  return ratio <= 1
    ? { width: `${28 * ratio}px`, height: "28px" }
    : { width: "28px", height: `${28 / ratio}px` };
}

function updateNumber(value: string | number): void {
  const number = Number(value);

  if (Number.isFinite(number)) emit("change", number);
}

function updateSelect(value: unknown): void {
  if (typeof value === "string") emit("change", value);
}

function updateSlider(value: number[] | undefined): void {
  if (value?.[0] !== undefined) emit("change", value[0]);
}
</script>

<template>
  <div class="space-y-3">
    <template v-if="field.kind === 'aspect-ratio'">
      <div class="flex h-5 items-center">
        <span class="text-sm font-medium">{{ field.label }}</span>
      </div>
      <div class="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background/45 p-1">

          <!-- Portrait -->
          <Button type="button" size="xs" :variant="orientation === 'landscape' ? 'ghost' : 'secondary'" class="w-full rounded-md" @click="emit('orientationChange', 'portrait')">
            <span class="h-3.5 w-2 rounded-[2px] border border-current" />
            Portrait
            <span v-if="orientation !== 'landscape'" class="sr-only">selected</span>
          </Button>

          <!-- Landscape -->
          <Button type="button" size="xs" :variant="orientation === 'landscape' ? 'secondary' : 'ghost'" class="w-full rounded-md" @click="emit('orientationChange', 'landscape')">
            <span class="h-2 w-3.5 rounded-[2px] border border-current" />
            Landscape
            <span v-if="orientation === 'landscape'" class="sr-only">selected</span>
          </Button>
      </div>

      <div class="grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-2">

        <!-- Choose aspect ratio -->
        <Button v-for="option in field.options ?? []" :key="option.value" type="button" size="sm" :variant="String(value) === option.value ? 'accent' : 'outline'" class="aspect-square h-auto! w-full flex-col gap-1 rounded-lg p-1! text-[11px]" @click="updateSelect(option.value)">
          <span class="leading-none">{{ option.label }}</span>
          <span class="flex h-7 items-center justify-center">
            <span class="block rounded-[2px] border-2 border-current" :style="ratioIconStyle(option.value)" />
          </span>
          <span v-if="String(value) === option.value" class="sr-only">selected</span>
        </Button>
      </div>
    </template>

    <template v-else-if="field.kind === 'resolution'">
      <div class="flex h-5 items-center">
        <span class="text-sm font-medium">{{ field.label }}</span>
      </div>
      <div class="grid grid-cols-3 gap-1 rounded-lg border border-border bg-background/45 p-1">

        <!-- Low -->
        <Button type="button" size="xs" :variant="quality === 'low' ? 'secondary' : 'ghost'" class="w-full rounded-md" @click="emit('qualityChange', 'low')">
          Low
          <span v-if="quality === 'low'" class="sr-only">selected</span>
        </Button>

        <!-- Med -->
        <Button type="button" size="xs" :variant="quality === 'med' ? 'secondary' : 'ghost'" class="w-full rounded-md" @click="emit('qualityChange', 'med')">
          Med
          <span v-if="quality === 'med'" class="sr-only">selected</span>
        </Button>

        <!-- High -->
        <Button type="button" size="xs" :variant="quality === 'high' ? 'secondary' : 'ghost'" class="w-full rounded-md" @click="emit('qualityChange', 'high')">
          High
          <span v-if="quality === 'high'" class="sr-only">selected</span>
        </Button>
      </div>

      <div class="grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-2">

        <!-- Choose resolution tier -->
        <Button v-for="option in field.options ?? []" :key="option.value" type="button" size="sm" :variant="String(value) === option.value ? 'accent' : 'outline'" class="aspect-square h-auto! w-full rounded-lg p-1! text-sm" @click="updateSelect(option.value)">
          <span>{{ option.label }}</span>
          <span v-if="String(value) === option.value" class="sr-only">selected</span>
        </Button>
      </div>
    </template>

    <div v-else-if="field.kind === 'toggle'" class="flex items-center justify-between gap-4 rounded-lg border border-border bg-background/45 px-3 py-3">
      <div class="space-y-0.5">
        <Label :for="inputId">{{ field.label }}</Label>
        <p v-if="field.description" class="text-xs text-foreground-muted">{{ field.description }}</p>
      </div>

      <!-- Toggle setting -->
      <Switch :id="inputId" :model-value="Boolean(value)" @update:model-value="emit('change', $event)" />
    </div>

    <template v-else>
      <div class="flex items-center justify-between gap-3">
        <Label :for="inputId">{{ field.label }}</Label>
        <span v-if="field.kind === 'slider'" class="font-mono text-xs tabular-nums text-foreground-muted">
          {{ value }}{{ field.unit }}
        </span>
      </div>

      <!-- Select setting -->
      <Select v-if="field.kind === 'select'" :model-value="String(value)" @update:model-value="updateSelect">
        <SelectTrigger :id="inputId" size="sm" class="w-full">
          <SelectValue :placeholder="field.label" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem v-for="option in field.options ?? []" :key="option.value" :value="option.value">
            {{ option.label }}
          </SelectItem>
        </SelectContent>
      </Select>

      <!-- Slider setting -->
      <Slider v-else-if="field.kind === 'slider'" :id="inputId" :model-value="[numericValue]" :min="field.min" :max="field.max" :step="field.step" size="sm" @update:model-value="updateSlider" />

      <!-- Number setting -->
      <Input
        v-else
        :id="inputId"
        type="number"
        size="sm"
        :model-value="numericValue"
        :min="field.min"
        :max="field.max"
        :step="field.step"
        class="max-w-40"
        @update:model-value="updateNumber" />

      <p v-if="field.description" class="text-xs leading-relaxed text-foreground-muted">{{ field.description }}</p>
    </template>
  </div>
</template>
