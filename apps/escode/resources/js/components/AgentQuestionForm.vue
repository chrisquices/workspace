<script setup lang="ts">
import { HttpCancelledError } from "@inertiajs/core";
import { useHttp } from "@inertiajs/vue3";
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Questionnaire, QuestionnaireActions, QuestionnaireChoice, QuestionnaireChoiceDescription, QuestionnaireChoices, QuestionnaireDescription, QuestionnaireError, QuestionnaireInput, QuestionnaireItem, QuestionnaireNext, QuestionnaireProgress, QuestionnaireSkip, QuestionnaireSubmit, QuestionnaireTitle } from "workspace-packages/ui/questionnaire";
import type { QuestionnaireInputType } from "workspace-packages/ui/questionnaire";
import * as AgentController from "@/actions/App/Http/Controllers/AgentController";
import type { AgentFormField, AgentFormValue, AgentQuestion } from "@/types/opencode";

const props = defineProps<{ question: AgentQuestion; conversationId: string; active: boolean }>();
const emit = defineEmits<{ answered: [] }>();
const questionnaire = ref<InstanceType<typeof Questionnaire>>();
const form = useHttp<{ answer: Record<string, AgentFormValue> }>({
  answer: Object.fromEntries(props.question.fields.filter(function (field) {
    return field.default !== undefined || field.type === "boolean";
  }).map(function (field) {
    return [field.key, field.default ?? false];
  })),
});
const fieldErrors = ref<Record<string, string>>({});
const fields = computed(function () {
  return props.question.fields.filter(function (field) {
    return field.type !== "external" && !field.hidden && applicable(field);
  });
});
const externalFields = computed(function () {
  return props.question.fields.filter(function (field) {
    return field.type === "external" && !field.hidden && applicable(field);
  });
});
const activeItem = ref("");

function applicable(field: AgentFormField): boolean {
  return (field.when ?? []).every(function (condition) {
    const value = form.answer[condition.key];

    return condition.op === "eq" ? value === condition.value : value !== condition.value;
  });
}

function choices(field: AgentFormField): { value: string; label: string; description?: string }[] {
  return field.type === "boolean" ? [{ value: "true", label: "Yes" }, { value: "false", label: "No" }] : field.options ?? [];
}

function defaultValues(field: AgentFormField): string[] {
  const value = form.answer[field.key];

  return value === undefined ? [] : [value].flat().map(String);
}

function inputDefault(field: AgentFormField): string {
  return defaultValues(field).filter(function (value) {
    return !choices(field).some(function (choice) {
      return choice.value === value;
    });
  }).join(", ");
}

function inputType(field: AgentFormField): QuestionnaireInputType {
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

async function syncAnswers(event?: Event): Promise<void> {
  const input = event?.target as HTMLInputElement | undefined;

  // Choices commit on change, after the native input event.
  if (event?.type === "input" && (input?.type === "radio" || input?.type === "checkbox")) return;

  await nextTick();
  const element = questionnaire.value?.$el;

  if (!(element instanceof HTMLFormElement)) return;

  const data = new FormData(element);
  const answer = { ...form.answer };

  for (const field of fields.value) {
    const values = data.getAll(field.key).map(String);

    if (!values.length) {
      delete answer[field.key];
      continue;
    }
    if (field.type === "multiselect") {
      answer[field.key] = [...new Set(values.flatMap(function (value) {
        return choices(field).some(function (choice) {
          return choice.value === value;
        }) ? [value] : value.split(/[,\n]/).map(function (item) {
          return item.trim();
        }).filter(Boolean);
      }))];
    } else if (field.type === "boolean") {
      answer[field.key] = values[0] === "true";
    } else {
      answer[field.key] = field.type === "number" || field.type === "integer" ? Number(values[0]) : values[0];
    }
  }

  form.answer = answer;
  fieldErrors.value = {};
  form.clearErrors();

  if (event?.type === "change" && input?.type === "radio" && fields.value.length === 1 && fields.value[0]?.key === input.name) {
    await nextTick();

    if (props.active && !form.processing) element.requestSubmit();
  }
}

async function submit(): Promise<void> {
  await syncAnswers();

  if (!props.active || form.processing) return;

  const answer: Record<string, AgentFormValue> = {};

  for (const field of props.question.fields) {
    if (field.type === "external" || !applicable(field)) continue;

    const value = form.answer[field.key];

    if (Array.isArray(value) && (value.length < Math.max(field.minItems ?? 0, field.required ? 1 : 0) || value.length > (field.maxItems ?? Infinity))) {
      const error = `Check the number of choices for ${field.title ?? field.key}.`;

      fieldErrors.value = { [field.key]: error };
      activeItem.value = field.key;
      form.setError("answer", error);

      return;
    }
    if (value !== undefined && value !== "") answer[field.key] = value;
  }

  try {
    await form.transform(function () {
      return { answer };
    }).post(AgentController.replyForm.url({ conversationId: props.conversationId, formId: props.question.id }));

    if (form.wasSuccessful) emit("answered");
  } catch (error) {
    if (error instanceof HttpCancelledError) return;

    form.setError("answer", "Unable to submit these answers. Review them and try again.");
  }
}

watch(function () {
  return props.active;
}, function (active) {
  if (!active) form.cancel();
});
onBeforeUnmount(function () {
  form.cancel();
});
</script>

<template>
  <Questionnaire ref="questionnaire" v-model:item="activeItem" :no-validate="false" :inert="!active || form.processing" class="max-h-[60vh] overflow-y-auto rounded-2xl  p-4" @input="syncAnswers($event)" @change="syncAnswers($event)" @submit.prevent="submit()">
    <p class="text-sm font-medium">{{ question.title }}</p>
    <QuestionnaireProgress v-if="fields.length > 1" />
    <div v-for="field in externalFields" :key="field.key" class="space-y-2 text-sm">
      <p v-if="field.description">{{ field.description }}</p>

      <!-- Open requested page -->
      <Button v-if="externalUrl(field)" as-child type="button" variant="outline" size="sm">
        <a :href="externalUrl(field)" target="_blank" rel="noopener noreferrer">{{ field.title ?? "Open requested page" }}</a>
      </Button>
    </div>
    <QuestionnaireItem v-for="field in fields" :key="field.key" :name="field.key" :required="field.required" :multiple="field.type === 'multiselect'" :invalid="!!fieldErrors[field.key]" @update:status="syncAnswers()">
      <QuestionnaireTitle>{{ field.title ?? field.key }}</QuestionnaireTitle>
      <QuestionnaireDescription v-if="field.description">{{ field.description }}</QuestionnaireDescription>
      <QuestionnaireChoices>
        <QuestionnaireChoice v-for="option in choices(field)" :key="option.value" :value="option.value" :default-checked="defaultValues(field).includes(option.value)">
          <span>{{ option.label }}</span>
          <QuestionnaireChoiceDescription v-if="option.description">{{ option.description }}</QuestionnaireChoiceDescription>
        </QuestionnaireChoice>
        <QuestionnaireInput v-if="!choices(field).length || field.custom" :default-value="inputDefault(field)" :type="inputType(field)" :placeholder="field.type === 'multiselect' ? 'Other answers, separated by commas' : field.placeholder" :min="field.minimum" :max="field.maximum" :minlength="field.minLength" :maxlength="field.maxLength" :step="field.type === 'integer' ? 1 : 'any'" :pattern="field.pattern" />
      </QuestionnaireChoices>
      <QuestionnaireError>{{ fieldErrors[field.key] ?? "Choose an answer to continue, or skip an optional question." }}</QuestionnaireError>
    </QuestionnaireItem>
    <p v-if="form.hasErrors" class="text-xs text-destructive" role="alert">{{ Object.values(form.errors)[0] }}</p>
    <QuestionnaireActions v-if="fields.length" class="flex items-center">
      <QuestionnaireSkip :disabled="form.processing" class="col-auto row-auto min-w-0 flex-1 justify-self-auto" />
      <QuestionnaireNext :disabled="form.processing" class="col-auto row-auto min-w-0 flex-1 justify-self-auto">Submit answers</QuestionnaireNext>
      <QuestionnaireSubmit :disabled="form.processing" class="col-auto row-auto min-w-0 flex-1 justify-self-auto">{{ form.processing ? "Submitting…" : "Submit answers" }}</QuestionnaireSubmit>
    </QuestionnaireActions>

    <!-- Submit answers -->
    <Button v-else type="submit" variant="primary" size="sm" :disabled="form.processing">
      {{ form.processing ? "Submitting…" : "Submit answers" }}
    </Button>

  </Questionnaire>
</template>
