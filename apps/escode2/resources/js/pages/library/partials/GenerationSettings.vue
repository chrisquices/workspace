<script setup lang="ts">
import type { AcceptableValue } from "reka-ui";
import { useId } from "vue";
import { useInertiaPlus } from "workspace-packages/inertia-plus";
import { Button } from "workspace-packages/ui/button";
import { Textarea } from "workspace-packages/ui/textarea";
import { Input } from "workspace-packages/ui/input";
import { Separator } from "workspace-packages/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "workspace-packages/ui/tabs";
import { Field, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import GenerationPicker from "@/pages/library/partials/GenerationPicker.vue";
import type { PreferredModel } from "@/types/agent";

type GenerationModel = PreferredModel & { thumbnailUrl?: string; family?: string };

const props = withDefaults(defineProps<{ preferredModels?: GenerationModel[] }>(), {
  preferredModels: function () {
    return [
      { id: 1, providerId: "placeholder", modelId: "sdxl", name: "Stable Diffusion XL", family: "Stable Diffusion", thumbnailUrl: "https://picsum.photos/seed/sdxl/80/80", metadata: { enabled: true } },
      { id: 2, providerId: "placeholder", modelId: "illustrious", name: "Stable Diffusion Illustrious", family: "Stable Diffusion", thumbnailUrl: "https://picsum.photos/seed/illustrious/80/80", metadata: { enabled: true } },
      { id: 3, providerId: "placeholder", modelId: "dreamshaper", name: "Stable Diffusion DreamShaper", family: "Stable Diffusion", thumbnailUrl: "https://picsum.photos/seed/dreamshaper/80/80", metadata: { enabled: true } },
    ];
  },
});
const id = useId();
const styles = [
  { id: "base", name: "Base", family: "Realistic", thumbnailUrl: "https://picsum.photos/seed/style-base/80/80" },
  { id: "sentry", name: "Sentry", family: "Realistic", thumbnailUrl: "https://picsum.photos/seed/style-sentry/80/80" },
  { id: "anitoon", name: "Anitoon", family: "Anime", thumbnailUrl: "https://picsum.photos/seed/style-anitoon/80/80" },
  { id: "yuzu", name: "Yuzu", family: "Anime", thumbnailUrl: "https://picsum.photos/seed/style-yuzu/80/80" },
];
const characters = [
  { id: "dawn", name: "Dawn", thumbnailUrl: "https://picsum.photos/seed/character-dawn/80/80" },
  { id: "ash-ketchum", name: "Ash Ketchum", thumbnailUrl: "https://picsum.photos/seed/character-ash/80/80" },
  { id: "hestia", name: "Hestia", thumbnailUrl: "https://picsum.photos/seed/character-hestia/80/80" },
  { id: "luffy", name: "Luffy", thumbnailUrl: "https://picsum.photos/seed/character-luffy/80/80" },
];
const settings = useInertiaPlus({
  positivePrompt: "",
  negativePrompt: "",
  orientation: "portrait",
  aspectRatio: "9:16",
  width: "",
  height: "",
  resolution: "1K",
  selectedModel: props.preferredModels[0],
  selectedStyle: styles[0],
  selectedCharacter: characters[0],
  selectedVariant: null as string | null,

  setAspectRatio(aspectRatio: string): void {
    this.aspectRatio = aspectRatio;
  },

  setResolution(resolution: string): void {
    this.resolution = resolution;
  },

  setStyle(value: AcceptableValue): void {
    const style = styles.find(function (style) {
      return style.id === value;
    });

    if (style) this.selectedStyle = style;
  },

  setCharacter(value: AcceptableValue): void {
    const character = characters.find(function (character) {
      return character.id === value;
    });

    if (character) this.selectedCharacter = character;
  },

  // Models
  setModel(value: AcceptableValue): void {
    const model = props.preferredModels.find(function (model) {
      return model.id === value && model.metadata?.enabled === true;
    });

    if (!model) return;

    this.selectedModel = model;
    this.selectedVariant = null;
  },

  // Variants
  setVariant(value: AcceptableValue): void {
    if (value === "__automatic__") {
      this.selectedVariant = null;
      return;
    }

    if (typeof value !== "string") return;
    if (!this.selectedModel?.metadata?.variants?.includes(value)) return;

    this.selectedVariant = value;
  },

});
</script>

<template>
  <FieldGroup class="gap-5">
    <div class="grid grid-cols-3 gap-2">
    <GenerationPicker label="Model" title="Models" :items="preferredModels" :selected="settings.selectedModel" @select="settings.setModel" />
    <GenerationPicker label="Style" title="Styles" :items="styles" :selected="settings.selectedStyle" @select="settings.setStyle" />
    <GenerationPicker label="Character" title="Characters" :items="characters" :selected="settings.selectedCharacter" @select="settings.setCharacter" />
    </div>
    <Separator />
    <Tabs v-model="settings.orientation">
      <TabsList aria-label="Orientation" class="w-full">
        <TabsTrigger value="portrait">Portrait</TabsTrigger>
        <TabsTrigger value="landscape">Landscape</TabsTrigger>
      </TabsList>
    </Tabs>
    <Field orientation="vertical">
      <div role="group" aria-label="Aspect ratio" class="grid grid-cols-5 gap-1">
        <Button v-for="aspectRatio in ['auto', '1:1', '1:2', '2:3', '9:16']" :key="aspectRatio" type="button" :variant="settings.aspectRatio === aspectRatio ? 'primary' : 'secondary'" :aria-pressed="settings.aspectRatio === aspectRatio" :aria-label="aspectRatio === 'auto' ? 'Automatic aspect ratio' : aspectRatio" size="sm" class="min-w-0 px-0" @click="settings.setAspectRatio(aspectRatio)">
          {{ aspectRatio === 'auto' ? 'Auto' : aspectRatio }}
        </Button>
      </div>
    </Field>
    <Separator />
    <Field orientation="vertical">
      <FieldLabel class="sr-only">Resolution</FieldLabel>
      <div class="grid grid-cols-5 gap-1">
        <!-- Select resolution -->
        <Button v-for="resolution in ['1K', '2K', '3K', '4K', '5K']" :key="resolution" type="button" :variant="settings.resolution === resolution ? 'primary' : 'secondary'" size="sm" class="min-w-0 px-0" @click="settings.setResolution(resolution)">
          {{ resolution }}
        </Button>
      </div>
    </Field>
    <div class="grid w-full grid-cols-5 items-center gap-1">
      <Field orientation="vertical" class="col-span-2 min-w-0">
        <FieldLabel :for="`${id}-width`" class="sr-only">Width</FieldLabel>
        <Input :id="`${id}-width`" v-model="settings.width" type="number" placeholder="Width" class="w-full min-w-0" />
      </Field>
      <span aria-hidden="true" class="text-center text-foreground-muted">×</span>
      <Field orientation="vertical" class="col-span-2 min-w-0">
        <FieldLabel :for="`${id}-height`" class="sr-only">Height</FieldLabel>
        <Input :id="`${id}-height`" v-model="settings.height" type="number" placeholder="Height" class="w-full min-w-0" />
      </Field>
    </div>
    <Separator />
    <Field orientation="vertical" v-if="settings.selectedModel?.metadata?.variants?.length">
      <FieldLabel :for="`${id}-variant`">Variant</FieldLabel>
      <Select :model-value="settings.selectedVariant ?? '__automatic__'" @update:model-value="settings.setVariant($event)">
        <SelectTrigger :id="`${id}-variant`" class="w-full"><SelectValue placeholder="Auto" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__automatic__">Auto</SelectItem>
          <SelectItem v-for="(variant, index) in settings.selectedModel.metadata.variants" :key="variant" :value="variant">
            {{ settings.selectedModel.metadata.variantsFormatted?.[index] ?? variant }}
          </SelectItem>
        </SelectContent>
      </Select>
    </Field>
    <Field orientation="vertical">
      <FieldLabel :for="`${id}-positive-prompt`" class="sr-only">Positive prompt</FieldLabel>
      <Textarea :id="`${id}-positive-prompt`" v-model="settings.positivePrompt" placeholder="Positive prompt" class="min-h-28" />
    </Field>
    <Field orientation="vertical">
      <FieldLabel :for="`${id}-negative-prompt`" class="sr-only">Negative prompt</FieldLabel>
      <Textarea :id="`${id}-negative-prompt`" v-model="settings.negativePrompt" placeholder="Negative prompt" class="min-h-20" />
    </Field>
  </FieldGroup>
</template>
