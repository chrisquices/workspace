<script setup lang="ts">
import { Head } from "@inertiajs/vue3";
import { ChevronRight, ImagePlus, Sparkles } from "@lucide/vue";
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Input } from "workspace-packages/ui/input";
import { Label } from "workspace-packages/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "workspace-packages/ui/tabs";
import { Textarea } from "workspace-packages/ui/textarea";
import GenerationField from "@/pages/generation/partials/GenerationField.vue";
import GenerationPreview from "@/pages/generation/partials/GenerationPreview.vue";
import { previewModels } from "@/pages/generation/models";
import type { GenerationModel, GenerationTab, GenerationValue } from "@/pages/generation/models";

type Draft = {
  positivePrompt: string;
  negativePrompt: string;
  orientation: "portrait" | "landscape";
  quality: "low" | "med" | "high";
  imageCount: string;
  seed: number;
  values: Record<string, GenerationValue>;
};

const props = defineProps<{ models?: GenerationModel[] }>();

const models = computed(function () {
  return props.models?.length ? props.models : previewModels;
});
const selectedModelId = ref(models.value[0].id);
const selectedTabId = ref(models.value[0].tabs[0].id);
const selectedModel = computed(function () {
  return models.value.find(function (model) {
    return model.id === selectedModelId.value;
  }) ?? models.value[0];
});
const selectedTab = computed(function () {
  return selectedModel.value.tabs.find(function (tab) {
    return tab.id === selectedTabId.value;
  }) ?? selectedModel.value.tabs[0];
});
const draftKey = computed(function () {
  return selectedModel.value.id + ":" + selectedTab.value.id;
});
const sourceUrls = reactive<Record<string, string | null>>({});

function newDraft(tab: GenerationTab): Draft {
  return {
    positivePrompt: "",
    negativePrompt: "",
    orientation: "portrait",
    quality: "med",
    imageCount: "1",
    seed: 42,
    values: Object.fromEntries(tab.groups.flatMap(function (group) {
      return group.fields.map(function (field) {
        return [field.id, field.defaultValue];
      });
    })),
  };
}

function createDrafts(availableModels: GenerationModel[]): Record<string, Draft> {
  const initialDrafts: Record<string, Draft> = {};

  for (const model of availableModels) {
    for (const tab of model.tabs) {
      initialDrafts[model.id + ":" + tab.id] = newDraft(tab);
    }
  }

  return initialDrafts;
}

const drafts = reactive(createDrafts(models.value));
const draft = computed(function () {
  return drafts[draftKey.value];
});
const sourceUrl = computed(function () {
  return sourceUrls[draftKey.value] ?? null;
});
const basicGroups = computed(function () {
  return selectedTab.value.groups.filter(function (group) {
    return !group.advanced;
  });
});
const imageCountOptions = computed(function () {
  return Array.from({ length: selectedTab.value.maxImages ?? 4 }, function (_value, index) {
    return String(index + 1);
  });
});
const brushSize = computed(function () {
  const value = draft.value.values.brushSize;

  return typeof value === "number" ? value : 32;
});

watch(selectedModelId, function () {
  selectedTabId.value = selectedModel.value.tabs[0].id;
});

onBeforeUnmount(function () {
  for (const url of Object.values(sourceUrls)) {
    if (url) URL.revokeObjectURL(url);
  }
});

function selectTab(value: unknown): void {
  if (typeof value === "string" && selectedModel.value.tabs.some(function (tab) {
    return tab.id === value;
  })) {
    selectedTabId.value = value;
  }
}

function selectModel(value: unknown): void {
  if (typeof value === "string" && models.value.some(function (model) {
    return model.id === value;
  })) {
    selectedModelId.value = value;
  }
}

function updateField(id: string, value: GenerationValue): void {
  draft.value.values[id] = value;
}

function updateImageCount(value: unknown): void {
  if (typeof value === "string" && imageCountOptions.value.includes(value)) draft.value.imageCount = value;
}

function updateSeed(value: string | number): void {
  const number = Number(value);

  if (Number.isInteger(number) && number >= 0) draft.value.seed = number;
}

function chooseSource(): void {
  document.getElementById("generation-source-input")?.click();
}

function updateSource(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file || !file.type.startsWith("image/")) return;

  const previousUrl = sourceUrls[draftKey.value];

  if (previousUrl) URL.revokeObjectURL(previousUrl);

  sourceUrls[draftKey.value] = URL.createObjectURL(file);
  input.value = "";
}
</script>

<template>
  <Head />

  <div class="flex h-full min-h-0 min-w-0 flex-col gap-2 overflow-y-auto lg:flex-row lg:overflow-x-auto lg:overflow-y-hidden">
    <section class="flex w-full min-h-[560px] min-w-0 shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-popover! lg:h-full lg:min-h-0 lg:min-w-[380px] lg:flex-1">
      <div class="shrink-0 space-y-5 border-b border-border px-5 py-5 lg:px-6">
        <div class="space-y-2">
          <Label for="generation-model">Model</Label>

          <!-- Model selector -->
          <Select :model-value="selectedModelId" @update:model-value="selectModel">
            <SelectTrigger id="generation-model" class="h-11 w-full text-sm font-medium">
              <SelectValue placeholder="Choose a model" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem v-for="model in models" :key="model.id" :value="model.id">{{ model.label }}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <!-- Available actions -->
        <Tabs :model-value="selectedTabId" class="gap-0" @update:model-value="selectTab">
          <TabsList class="flex h-auto w-full justify-start overflow-x-auto p-1">
            <TabsTrigger v-for="tab in selectedModel.tabs" :key="tab.id" :value="tab.id" class="min-h-8 flex-none px-3 text-xs">{{ tab.label }}</TabsTrigger>
          </TabsList>

          <!-- Selected action -->
          <TabsContent :value="selectedTabId" class="sr-only">{{ selectedTab.label }}</TabsContent>

        </Tabs>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-5 lg:px-6">
        <div class="space-y-7 pb-3">
          <section v-if="selectedTab.source !== 'none'" class="space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-xs font-semibold uppercase tracking-wide text-foreground-muted">Source image</h2>
              <span v-if="sourceUrl" class="text-xs text-foreground-muted">Ready</span>
            </div>

            <!-- Source image file picker -->
            <Input
              id="generation-source-input"
              type="file"
              accept="image/*"
              class="sr-only"
              @change="updateSource" />

            <!-- Choose source image -->
            <Button type="button" variant="secondary" size="sm" class="group h-auto! w-full justify-start gap-3 rounded-xl border-dashed bg-background/45 p-3 text-left hover:bg-background" @click="chooseSource">
              <div class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface">
                <img v-if="sourceUrl" :src="sourceUrl" alt="Selected source" class="size-full object-cover" />
                <ImagePlus v-else class="size-5 text-foreground-muted" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium">{{ sourceUrl ? 'Change image' : 'Choose an image' }}</p>
                <p class="mt-0.5 text-xs text-foreground-muted">
                  {{ selectedTab.source === 'mask' ? 'Paint the mask on the canvas.' : 'Use it as the starting point.' }}
                </p>
              </div>
              <ChevronRight class="size-4 text-foreground-muted transition-transform group-hover:translate-x-0.5" />
            </Button>
          </section>

          <section class="space-y-4">
            <div class="space-y-2">
              <Label for="generation-positive-prompt">Describe your image</Label>

              <!-- Positive prompt -->
              <Textarea id="generation-positive-prompt" :model-value="draft.positivePrompt" placeholder="Describe what you want to create..." class="min-h-32 resize-y leading-relaxed" @update:model-value="draft.positivePrompt = String($event)" />
            </div>

            <div v-if="selectedTab.negativePrompt" class="space-y-2">
              <Label for="generation-negative-prompt">What to avoid</Label>

              <!-- Negative prompt -->
              <Textarea id="generation-negative-prompt" :model-value="draft.negativePrompt" placeholder="Anything you want to avoid..." class="min-h-20 resize-y leading-relaxed" @update:model-value="draft.negativePrompt = String($event)" />
            </div>
          </section>

          <section v-for="group in basicGroups" :key="group.title" class="@container space-y-4 border-t border-border pt-5">
            <div class="grid items-start gap-5 @min-[30rem]:grid-cols-2">
              <GenerationField
                v-for="field in group.fields"
                :key="field.id"
                :field="field"
                :value="draft.values[field.id] ?? field.defaultValue"
                :aspect-ratio="String(draft.values.aspectRatio ?? '1:1')"
                :orientation="draft.orientation"
                :quality="draft.quality"
                :class="[field.kind === 'slider' || field.kind === 'toggle' || field.kind === 'number' ? '@min-[30rem]:col-span-2' : '']"
                @change="updateField(field.id, $event)"
                @orientation-change="draft.orientation = $event"
                @quality-change="draft.quality = $event" />
            </div>
          </section>
        </div>
      </div>

      <footer class="shrink-0 border-t border-border bg-surface/95 px-5 py-4 lg:px-6">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="mr-auto space-y-1.5">
            <Label for="generation-seed">Seed</Label>

            <!-- Seed -->
            <Input
              id="generation-seed"
              type="number"
              size="sm"
              :model-value="draft.seed"
              :min="0"
              :step="1"
              class="w-24"
              @update:model-value="updateSeed" />
          </div>

          <div class="flex items-end gap-2">
            <div class="space-y-1.5">
              <Label for="generation-image-count">Images</Label>

              <!-- Image count -->
              <Select :model-value="draft.imageCount" @update:model-value="updateImageCount">
                <SelectTrigger id="generation-image-count" size="sm" class="w-20">
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem v-for="count in imageCountOptions" :key="count" :value="count">{{ count }}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <!-- Generate image -->
            <Button type="button" variant="primary" size="sm" disabled class="min-w-28">
              <Sparkles class="size-4" />
              Generate
            </Button>
          </div>
        </div>
      </footer>
    </section>

    <GenerationPreview
      :draft-key="draftKey"
      :model-name="selectedModel.label"
      :tab-name="selectedTab.label"
      :source="selectedTab.source"
      :source-url="sourceUrl"
      :brush-size="brushSize"
      @upload="chooseSource" />
  </div>
</template>
