export type GenerationValue = string | number | boolean;

export type GenerationField = {
  id: string;
  label: string;
  kind: "select" | "slider" | "number" | "toggle" | "aspect-ratio" | "resolution";
  defaultValue: GenerationValue;
  description?: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { value: string; label: string }[];
};

export type GenerationGroup = {
  title: string;
  advanced?: boolean;
  fields: GenerationField[];
};

export type GenerationTab = {
  id: string;
  label: string;
  source: "none" | "image" | "mask";
  negativePrompt: boolean;
  maxImages?: number;
  groups: GenerationGroup[];
};

export type GenerationModel = {
  id: string;
  label: string;
  tabs: GenerationTab[];
};

const aspectRatios = [
  { value: "1:3", label: "1:3" },
  { value: "1:2", label: "1:2" },
  { value: "9:16", label: "9:16" },
  { value: "2:3", label: "2:3" },
  { value: "1:1", label: "1:1" },
];

const resolutions = [
  { value: "1K", label: "1K" },
  { value: "2K", label: "2K" },
  { value: "3K", label: "3K" },
  { value: "4K", label: "4K" },
  { value: "5K", label: "5K" },
];

export const previewModels: GenerationModel[] = [
  {
    id: "flux-2-4",
    label: "Flux 2.4",
    tabs: [
      {
        id: "create",
        label: "Create",
        source: "none",
        negativePrompt: true,
        maxImages: 4,
        groups: [
          {
            title: "Output",
            fields: [
              { id: "aspectRatio", label: "Aspect ratio", kind: "aspect-ratio", defaultValue: "9:16", options: aspectRatios },
              { id: "resolution", label: "Quality & resolution", kind: "resolution", defaultValue: "1K", options: resolutions },
            ],
          },
        ],
      },
      {
        id: "edit",
        label: "Edit",
        source: "image",
        negativePrompt: false,
        groups: [
          {
            title: "Edit settings",
            fields: [
              { id: "strength", label: "Amount of change", kind: "slider", defaultValue: 0.55, min: 0, max: 1, step: 0.05 },
              { id: "preserveComposition", label: "Keep the layout", kind: "toggle", defaultValue: true, description: "Keep the original framing close to the source." },
            ],
          },
        ],
      },
      {
        id: "image-to-image",
        label: "Image to image",
        source: "image",
        negativePrompt: true,
        groups: [
          {
            title: "Transformation",
            fields: [
              { id: "denoise", label: "Amount of change", kind: "slider", defaultValue: 0.6, min: 0, max: 1, step: 0.05 },
              { id: "aspectRatio", label: "Aspect ratio", kind: "aspect-ratio", defaultValue: "9:16", options: aspectRatios },
              { id: "resolution", label: "Quality & resolution", kind: "resolution", defaultValue: "1K", options: resolutions },
            ],
          },
        ],
      },
      {
        id: "inpaint",
        label: "Inpaint",
        source: "mask",
        negativePrompt: true,
        groups: [
          {
            title: "Mask & detail",
            fields: [
              { id: "brushSize", label: "Brush size", kind: "slider", defaultValue: 32, min: 8, max: 96, step: 1, unit: "px" },
              { id: "maskFeather", label: "Edge softness", kind: "slider", defaultValue: 12, min: 0, max: 48, step: 1, unit: "px" },
              { id: "denoise", label: "Amount of change", kind: "slider", defaultValue: 0.65, min: 0, max: 1, step: 0.05 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "studio-xl",
    label: "Studio XL",
    tabs: [
      {
        id: "create",
        label: "Create",
        source: "none",
        negativePrompt: true,
        maxImages: 8,
        groups: [
          {
            title: "Output",
            fields: [
              { id: "aspectRatio", label: "Aspect ratio", kind: "aspect-ratio", defaultValue: "1:1", options: aspectRatios },
              { id: "resolution", label: "Quality & resolution", kind: "resolution", defaultValue: "1K", options: resolutions },
            ],
          },
        ],
      },
    ],
  },
];
