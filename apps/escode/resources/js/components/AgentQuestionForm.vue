<script setup lang="ts">
import { HttpCancelledError } from "@inertiajs/core";
import { useHttp } from "@inertiajs/vue3";
import { computed, onBeforeUnmount } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { Label } from "workspace-packages/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import { Textarea } from "workspace-packages/ui/textarea";
import * as CodeController from "@/actions/App/Http/Controllers/CodeController";
import type { AgentFormField, AgentFormValue, AgentQuestion } from "@/types/opencode";

const props = defineProps<{ question: AgentQuestion; conversationId: string; panelId: string }>();
const emit = defineEmits<{ answered: [] }>();
const cancellation = useHttp({});
const form = useHttp<{ answer: Record<string, AgentFormValue> }>({
  answer: Object.fromEntries(props.question.fields.filter(function (field) {
    return field.default !== undefined || field.type === "boolean";
  }).map(function (field) {
    return [field.key, field.default ?? false];
  })),
});
const fields = computed(function () {
  return props.question.fields.filter(function (field) {
    return !field.hidden && applicable(field);
  });
});

function applicable(field: AgentFormField): boolean {
  return (field.when ?? []).every(function (condition) {
    const source = props.question.fields.find(function (candidate) {
      return candidate.key === condition.key;
    });
    const raw = form.answer[condition.key];
    const value = (source?.type === "number" || source?.type === "integer") && raw !== undefined && raw !== "" ? Number(raw) : raw;
    const equal = value === condition.value;

    return condition.op === "eq" ? equal : !equal;
  });
}

function fieldId(field: AgentFormField): string {
  return `${props.panelId}-${props.question.id}-${field.key}`;
}

function values(field: AgentFormField): string[] {
  const value = form.answer[field.key];

  return Array.isArray(value) ? value : [];
}

function toggleChoice(field: AgentFormField, value: string, checked: boolean): void {
  form.answer[field.key] = checked ? [...new Set([...values(field), value])] : values(field).filter(function (item) {
    return item !== value;
  });
}

function customValues(field: AgentFormField): string {
  return values(field).filter(function (value) {
    return !field.options?.some(function (option) {
      return option.value === value;
    });
  }).join("\n");
}

function setCustomValues(field: AgentFormField, input: string | number): void {
  const selected = values(field).filter(function (value) {
    return field.options?.some(function (option) {
      return option.value === value;
    });
  });
  form.answer[field.key] = [...new Set([...selected, ...String(input).split("\n").map(function (value) {
    return value.trim();
  }).filter(Boolean)])];
}

function inputType(field: AgentFormField): string {
  if (field.type === "number" || field.type === "integer") return "number";
  if (field.format === "uri") return "url";
  if (field.format === "date-time") return "datetime-local";

  return field.format ?? "text";
}

function externalUrl(field: AgentFormField): string | undefined {
  if (!field.url) return;

  try {
    const url = new URL(field.url);

    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    return;
  }
}

async function submit(): Promise<void> {
  if (form.processing || cancellation.processing) return;

  form.clearErrors();
  const answer: Record<string, AgentFormValue> = {};

  for (const field of props.question.fields) {
    if (field.type === "external" || !applicable(field)) continue;

    const value = form.answer[field.key] ?? (field.type === "boolean" ? false : undefined);

    if (field.required && (value === undefined || value === "" || (Array.isArray(value) && !value.length))) {
      form.setError("answer", `Answer ${field.title ?? field.key} before continuing.`);

      return;
    }
    if (Array.isArray(value) && ((field.minItems !== undefined && value.length < field.minItems) || (field.maxItems !== undefined && value.length > field.maxItems))) {
      form.setError("answer", `Check the number of choices for ${field.title ?? field.key}.`);

      return;
    }
    if (value !== undefined && value !== "") {
      answer[field.key] = field.type === "number" || field.type === "integer" ? Number(value) : value;
    }
  }

  try {
    await form.transform(function () {
      return { answer };
    }).post(CodeController.replyForm.url({ conversationId: props.conversationId, formId: props.question.id }));

    if (form.wasSuccessful) emit("answered");
  } catch (error) {
    if (error instanceof HttpCancelledError) return;

    form.setError("answer", "Unable to submit these answers. Review them and try again.");
  }
}

async function dismiss(): Promise<void> {
  if (form.processing || cancellation.processing) return;

  form.clearErrors();

  try {
    await cancellation.delete(CodeController.cancelForm.url({ conversationId: props.conversationId, formId: props.question.id }));

    if (cancellation.wasSuccessful) emit("answered");
  } catch (error) {
    if (error instanceof HttpCancelledError) return;

    form.setError("answer", "Unable to dismiss this question. Please try again.");
  }
}

onBeforeUnmount(function () {
  form.cancel();
  cancellation.cancel();
});
</script>

<template>

  <!-- Answer the agent’s questions -->
  <Form class="mx-4 my-2 space-y-4 rounded-lg border border-amber-400/40 bg-surface p-4 text-sm" @submit.prevent="submit()">
    <p class="font-medium">{{ question.title }}</p>
    <div v-for="field in fields" :key="field.key" class="space-y-2">
      <Label :for="fieldId(field)">{{ field.title ?? field.key }}{{ field.required ? " *" : "" }}</Label>
      <p v-if="field.description" class="text-xs text-foreground-muted">{{ field.description }}</p>

      <!-- Answer yes or no -->
      <Checkbox v-if="field.type === 'boolean'" :id="fieldId(field)" :model-value="form.answer[field.key] === true" :disabled="form.processing || cancellation.processing" @update:model-value="form.answer[field.key] = $event === true" />
      <div v-else-if="field.type === 'multiselect'" class="space-y-2">
        <div v-for="option in field.options" :key="option.value" class="flex items-start gap-2">

          <!-- Select this answer -->
          <Checkbox :id="`${fieldId(field)}-${option.value}`" :model-value="values(field).includes(option.value)" :disabled="form.processing || cancellation.processing" @update:model-value="toggleChoice(field, option.value, $event === true)" />
          <Label :for="`${fieldId(field)}-${option.value}`">{{ option.label }}</Label>
        </div>

        <!-- Enter additional answers -->
        <Textarea v-if="field.custom" :id="fieldId(field)" :model-value="customValues(field)" :disabled="form.processing || cancellation.processing" placeholder="Other answers, one per line" @update:model-value="setCustomValues(field, $event)" />
      </div>

      <!-- Choose an answer -->
      <Select v-else-if="field.options?.length && !field.custom" :model-value="String(form.answer[field.key] ?? '')" :disabled="form.processing || cancellation.processing" @update:model-value="form.answer[field.key] = String($event)">
        <SelectTrigger :id="fieldId(field)">
          <SelectValue placeholder="Choose an answer" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem v-for="option in field.options" :key="option.value" :value="option.value">
            <span>{{ option.label }}</span>
          </SelectItem>
        </SelectContent>
      </Select>

      <!-- Open requested page -->
      <Button v-else-if="field.type === 'external' && externalUrl(field)" as-child type="button" variant="outline" size="sm">
        <a :id="fieldId(field)" :href="externalUrl(field)" target="_blank" rel="noopener noreferrer">Open requested page</a>
      </Button>
      <template v-else-if="field.type !== 'external'">

        <!-- Enter an answer -->
        <Input
          :id="fieldId(field)"
          :type="inputType(field)"
          :model-value="String(form.answer[field.key] ?? '')"
          :placeholder="field.placeholder"
          :required="field.required"
          :min="field.minimum"
          :minlength="field.minLength"
          :max="field.maximum"
          :maxlength="field.maxLength"
          :step="field.type === 'integer' ? 1 : 'any'"
          :pattern="field.pattern"
          :disabled="form.processing || cancellation.processing"
          :list="field.custom && field.options?.length ? `${fieldId(field)}-options` : undefined"
          @update:model-value="form.answer[field.key] = $event" />
        <datalist v-if="field.custom && field.options?.length" :id="`${fieldId(field)}-options`">
          <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
        </datalist>
      </template>
    </div>
    <p v-if="form.hasErrors" class="text-xs text-destructive" role="alert">{{ Object.values(form.errors)[0] }}</p>

    <!-- Submit answers -->
    <Button type="submit" variant="primary" size="sm" :disabled="form.processing || cancellation.processing">
      {{ form.processing ? "Submitting…" : "Submit answers" }}
    </Button>

    <!-- Dismiss question -->
    <Button type="button" variant="outline" size="sm" :disabled="form.processing || cancellation.processing" @click="dismiss()">
      {{ cancellation.processing ? "Dismissing…" : "Dismiss question" }}
    </Button>
  </Form>
</template>
