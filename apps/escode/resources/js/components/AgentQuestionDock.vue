<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import AgentQuestionForm from "@/components/AgentQuestionForm.vue";
import type { AgentQuestion } from "@/types/opencode";

type Phase = "composer" | "composer-leaving" | "question-entering" | "question" | "question-leaving" | "composer-entering";

const props = defineProps<{ questions: AgentQuestion[]; conversationId: string | null; selectionRevision: number }>();
const emit = defineEmits<{ answered: [] }>();
const phase = ref<Phase>("composer");
const completed = ref<string[]>([]);
const snapshot = shallowRef<{ question: AgentQuestion; conversationId: string; revision: number } | null>(null);
const pending = computed(function () {
  return props.questions.find(function (question) {
 return !completed.value.includes(question.id); 
});
});
const composerVisible = computed(function () {
  return phase.value === "composer" || phase.value === "composer-entering";
});
const questionVisible = computed(function () {
  return phase.value === "question" || phase.value === "question-entering";
});
const composerActive = computed(function () {
  return phase.value === "composer" && !pending.value;
});
const questionActive = computed(function () {
  return phase.value === "question" && snapshot.value?.revision === props.selectionRevision;
});

function showNext(): void {
  if (pending.value && props.conversationId) {

    // Keep this question and its answers mounted until its outgoing fade finishes.
    snapshot.value = { question: pending.value, conversationId: props.conversationId, revision: props.selectionRevision };
    phase.value = "question-entering";
  } else {
    snapshot.value = null;
    phase.value = "composer-entering";
  }
}

function reconcile(): void {
  if (phase.value === "composer" || phase.value === "composer-entering") {
    if (pending.value && props.conversationId) phase.value = "composer-leaving";
  } else if (phase.value === "question" || phase.value === "question-entering") {
    if (snapshot.value?.question.id !== pending.value?.id || snapshot.value?.revision !== props.selectionRevision) phase.value = "question-leaving";
  }
}

function composerLeft(): void {
  if (phase.value === "composer-leaving") showNext();
}

function questionnaireLeft(): void {
  if (phase.value === "question-leaving") showNext();
}

function answered(): void {
  if (!snapshot.value || snapshot.value.revision !== props.selectionRevision) return;

  completed.value = [...completed.value, snapshot.value.question.id];
  phase.value = "question-leaving";
  emit("answered");
}

watch(function () {
 return props.selectionRevision; 
}, function () {
  completed.value = [];
  reconcile();
});
watch(pending, reconcile, { flush: "post" });
onMounted(reconcile);

defineExpose({ active: composerActive });
</script>

<template>
  <div class="grid min-w-0" :data-question-phase="phase">
    <Transition enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0" @after-leave="composerLeft()" @after-enter="phase === 'composer-entering' && (phase = 'composer')">
      <div v-show="composerVisible" data-slot="agent-composer-layer" :inert="!composerActive" class="col-start-1 row-start-1 min-w-0">
        <slot :active="composerActive" />
      </div>
    </Transition>
    <Transition enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0" @after-leave="questionnaireLeft()" @after-enter="phase === 'question-entering' && (phase = 'question')">
      <div v-show="questionVisible" data-slot="agent-questionnaire-layer" :inert="!questionActive" class="col-start-1 row-start-1 min-w-0">
        <AgentQuestionForm v-if="snapshot" :key="`${snapshot.revision}-${snapshot.question.id}`" :question="snapshot.question" :conversation-id="snapshot.conversationId" :active="questionActive" @answered="answered()" />
      </div>
    </Transition>
  </div>
</template>
