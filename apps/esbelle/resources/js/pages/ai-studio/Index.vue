<script setup lang="ts">
import {Head, useHttp} from '@inertiajs/vue3';
import {Image, Sparkles, Upload} from '@lucide/vue';
import {computed, onBeforeUnmount, ref} from 'vue';
import type {DropzoneState} from 'workspace-packages/ui-engines/dropzone';
import {Button} from 'workspace-packages/ui/button';
import {Field, FieldDescription, FieldError, FieldLabel, FieldTitle} from 'workspace-packages/ui/field';
import {Form} from 'workspace-packages/ui/form';
import {Input} from 'workspace-packages/ui/input';
import {Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle} from 'workspace-packages/ui/page';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'workspace-packages/ui/select';
import {Spinner} from 'workspace-packages/ui/spinner';
import {Textarea} from 'workspace-packages/ui/textarea';
import {Dropzone, DropzoneProvider} from '@/components/Dropzone';
import {generate, show, workflow} from '@/routes/ai-studio';

type WorkflowInputs = {
  promptInputs: {nodeId: string; input: string; label: string; text: string}[];
  imageInputs: {nodeId: string; label: string}[];
};

type Job = {
  id: string;
  status: 'queued' | 'running' | 'canceling' | 'succeeded' | 'failed' | 'canceled' | 'expired';
  progress: number | null;
  images: {id: string; url: string}[];
  error: string | null;
};

type EditForm = {
  workflow: File | null;
  prompt: string;
  prompt_input: string;
  images: File[];
  submission_id: string;
};

const props = defineProps<{
  limits: {maxImages: number; maxImageSize: number; maxWorkflowSize: number; maxPromptLength: number};
}>();

const form = useHttp<EditForm, {id: string}>({workflow: null, prompt: '', prompt_input: '', images: [], submission_id: ''});
const inspection = useHttp<{workflow: File | null}, WorkflowInputs>({workflow: null});
const jobRequest = useHttp<Record<string, never>, Job>({});
const dropzone = ref<InstanceType<typeof DropzoneProvider> | null>(null);
const inputs = ref<WorkflowInputs | null>(null);
const workflowError = ref('');
const submissionError = ref('');
const pollError = ref('');
const imageError = ref('');
const imageVersion = ref(0);
const jobId = ref('');
const job = ref<Job | null>(null);
let pollTimer: ReturnType<typeof setTimeout> | undefined;
let pollStartedAt = 0;
let disposed = false;

const running = computed(() => Boolean(jobId.value) && (!job.value || ['queued', 'running', 'canceling'].includes(job.value.status)));
const busy = computed(() => form.processing || running.value);
const canSubmit = computed(() => !busy.value && !inspection.processing && inputs.value
  && form.prompt.trim() && form.prompt_input !== '' && form.images.length === inputs.value.imageInputs.length);
const originalPrompt = computed(() => inputs.value?.promptInputs[Number(form.prompt_input)]?.text ?? '');
const statusLabel = computed(() => {
  if (form.processing) return 'Uploading images and starting your edit…';
  if (!job.value || job.value.status === 'queued') return 'Waiting for ComfyUI…';
  if (job.value.status === 'canceling') return 'Canceling edit…';
  if (job.value.status === 'running') {
    return job.value.progress === null ? 'Creating your image…' : `Creating your image… ${Math.round(job.value.progress * 100)}%`;
  }

  return '';
});

async function selectWorkflow(event: Event): Promise<void> {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null;
  form.workflow = file;
  form.prompt_input = '';
  form.clearErrors();
  inputs.value = null;
  workflowError.value = '';
  inspection.clearErrors();

  if (!file) return;

  if (file.size > props.limits.maxWorkflowSize) {
    workflowError.value = `Choose a workflow smaller than ${props.limits.maxWorkflowSize / 1024 / 1024} MB.`;

    return;
  }

  inspection.workflow = file;

  try {
    const result = await inspection.post(workflow.url());

    if (disposed || !result) return;

    inputs.value = result;

    if (result.promptInputs.length === 1) form.prompt_input = '0';
  } catch {
    if (!disposed) workflowError.value = 'The workflow could not be read. Select the file again to retry.';
  }
}

function updateImages(state: DropzoneState): void {
  if (form.images.length === state.files.length && form.images.every((file, index) => file === state.files[index].file)) return;

  form.images = state.files.map(entry => entry.file);
  form.clearErrors();
}

function submissionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function submit(): Promise<void> {
  if (!canSubmit.value) return;

  clearTimeout(pollTimer);
  jobRequest.cancel();
  job.value = null;
  jobId.value = '';
  submissionError.value = '';
  pollError.value = '';
  imageError.value = '';
  form.submission_id = submissionId();

  try {
    const result = await form.post(generate.url());

    if (disposed || !result) return;

    jobId.value = result.id;
    pollStartedAt = Date.now();
    await pollJob();
  } catch {
    if (!disposed) submissionError.value = 'The submission could not be confirmed. Check Comfy Cloud before starting another edit.';
  }
}

async function pollJob(): Promise<void> {
  if (disposed || !jobId.value || jobRequest.processing) return;

  const requestedJobId = jobId.value;
  clearTimeout(pollTimer);
  pollError.value = '';

  try {
    const result = await jobRequest.get(show.url(requestedJobId));

    if (disposed || requestedJobId !== jobId.value || !result) return;

    job.value = result;
    imageVersion.value++;
    imageError.value = '';

    if (running.value) {
      if (Date.now() - pollStartedAt >= 10 * 60 * 1000) {
        pollError.value = 'This edit is taking longer than usual. Check again to continue waiting.';
      } else {
        pollTimer = setTimeout(() => void pollJob(), 2000);
      }
    }
  } catch {
    if (!disposed && requestedJobId === jobId.value) pollError.value = 'The result could not be checked. Check again to continue this edit.';
  }
}

function checkAgain(): void {
  pollStartedAt = Date.now();
  void pollJob();
}

onBeforeUnmount(() => {
  disposed = true;
  clearTimeout(pollTimer);
  inspection.cancel();
  form.cancel();
  jobRequest.cancel();
});
</script>

<template>
  <Head title="AI Studio"/>

  <Page class="mx-auto w-full max-w-6xl">

    <!-- AI Studio Page -->
    <PageSection>
      <PageSectionHeading>
        <PageSectionHeadingTitle as="h1">AI Studio</PageSectionHeadingTitle>
      </PageSectionHeading>

      <PageSectionContent class="grid items-start gap-8 lg:grid-cols-2">
        <Form @submit.prevent="submit">

          <!-- Workflow -->
          <Field orientation="vertical">
            <FieldLabel for="ai-workflow">Workflow</FieldLabel>
            <Input
              id="ai-workflow"
              type="file"
              accept=".json,application/json"
              :disabled="busy || inspection.processing"
              aria-describedby="ai-workflow-description"
              @change="selectWorkflow"
            />
            <FieldDescription id="ai-workflow-description">
              In ComfyUI, use File → Export Workflow (API), then choose the downloaded JSON.
            </FieldDescription>
            <p v-if="inspection.processing" class="flex items-center gap-2 text-sm text-foreground-muted" role="status">
              <Spinner class="size-4"/> Reading workflow…
            </p>
            <FieldError :errors="[workflowError, inspection.errors.workflow]"/>
          </Field>

          <!-- Workflow prompt -->
          <Field orientation="vertical" v-if="inputs && inputs.promptInputs.length > 1">
            <FieldLabel for="ai-prompt-input">Workflow prompt</FieldLabel>
            <Select v-model="form.prompt_input" :disabled="busy">
              <SelectTrigger id="ai-prompt-input" class="w-full">
                <SelectValue placeholder="Choose where your instructions go"/>
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="(input, index) in inputs.promptInputs" :key="index" :value="String(index)">
                  {{ input.label }}
                </SelectItem>
              </SelectContent>
            </Select>
            <FieldDescription>
              Choose the edit or positive prompt field. Other text stays as it is in your workflow.
            </FieldDescription>
            <p v-if="form.prompt_input !== '' && originalPrompt" class="line-clamp-2 text-xs text-foreground-muted">
              Current text: {{ originalPrompt }}
            </p>
          </Field>

          <!-- Edit instructions -->
          <Field orientation="vertical">
            <FieldLabel for="ai-prompt">Edit instructions</FieldLabel>
            <Textarea
              id="ai-prompt"
              v-model="form.prompt"
              placeholder="Describe what you want to change in the image…"
              class="min-h-32 resize-y"
              :maxlength="limits.maxPromptLength"
              :disabled="busy"
              required
            />
          </Field>

          <!-- Input images -->
          <Field orientation="vertical">
            <FieldTitle>Input images</FieldTitle>
            <DropzoneProvider
              ref="dropzone"
              :accept="['.jpg', '.jpeg', '.png', '.webp']"
              :max-size="limits.maxImageSize"
              :max-files="limits.maxImages"
              :disabled="busy"
              multiple-enabled
              @change="updateImages"
            >
              <Dropzone
                title="Drop your images here"
                :description="`PNG, JPG or WebP, up to ${limits.maxImageSize / 1024 / 1024} MB each.`"
                class="p-0"
              />

              <!-- Choose images -->
              <Button type="button" variant="outline" :disabled="busy" @click="dropzone?.openFilePicker()">
                <Upload class="size-4" aria-hidden="true"/>
                Choose images
              </Button>
            </DropzoneProvider>
            <template v-if="inputs">
              <FieldDescription>Choose {{ inputs.imageInputs.length }} image(s), in this order:</FieldDescription>
              <ol class="space-y-1 text-xs text-foreground-muted">
                <li v-for="(input, index) in inputs.imageInputs" :key="input.nodeId" class="break-words">
                  {{ index + 1 }}. {{ input.label }} — {{ form.images[index]?.name ?? 'No image selected' }}
                </li>
              </ol>
              <FieldError v-if="form.images.length > inputs.imageInputs.length" :errors="['Remove the extra images to match this workflow.']"/>
            </template>
          </Field>

          <FieldError :errors="[...Object.values(form.errors), submissionError]"/>

          <!-- Generate image -->
          <Button type="submit" :disabled="!canSubmit">
            <Spinner v-if="busy" class="size-4"/>
            <Sparkles v-else class="size-4" aria-hidden="true"/>
            Generate image
          </Button>
        </Form>

        <section aria-labelledby="ai-result-heading" class="min-w-0 space-y-4 lg:sticky lg:top-4">
          <h2 id="ai-result-heading" class="text-sm font-medium">Result</h2>
          <div v-if="job?.images.length" class="grid gap-4">
            <a v-for="(image, index) in job.images" :key="`${image.id}:${imageVersion}`" :href="image.url" target="_blank" rel="noopener noreferrer">
              <img
                :src="image.url"
                :alt="`Generated image ${index + 1}`"
                class="max-h-[36rem] w-full rounded-lg border border-border bg-surface object-contain"
                @error="imageError = 'The image could not be loaded. Check again to refresh its link.'"
              >
            </a>
          </div>
          <div v-else class="flex min-h-80 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-surface/50 p-8 text-center">
            <Spinner v-if="busy && !pollError" class="size-8 text-primary"/>
            <Image v-else class="size-8 text-foreground-muted" aria-hidden="true"/>
            <p class="text-sm text-foreground-muted" role="status" aria-live="polite">
              {{ busy && !pollError ? statusLabel : job?.error || 'Your edited image will appear here.' }}
            </p>
          </div>
          <FieldError :errors="[pollError, imageError]"/>

          <!-- Check again -->
          <Button v-if="pollError || imageError" type="button" variant="outline" :disabled="jobRequest.processing" @click="checkAgain">
            <Spinner v-if="jobRequest.processing" class="size-4"/>
            Check again
          </Button>
        </section>
      </PageSectionContent>
    </PageSection>
  </Page>
</template>
