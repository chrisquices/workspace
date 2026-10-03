<script setup lang="ts">
import { ArrowUp, Paperclip, Plus } from '@lucide/vue';
import { useInertiaPlusForm } from 'workspace-packages/inertia-plus';
import { Button } from 'workspace-packages/ui/button';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupTextarea,
} from 'workspace-packages/ui/input-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from 'workspace-packages/ui/select';
import type { AcceptableValue } from 'reka-ui';
import {
    computed,
    nextTick,
    onActivated,
    onDeactivated,
    onMounted,
    onUnmounted,
    ref,
    watch,
} from 'vue';
import * as CodeController from '@/actions/App/Http/Controllers/CodeController';
import type { PreferredModel } from '@/types/opencode';

const props = withDefaults(
    defineProps<{
        preferredModels: PreferredModel[];
        mode?: 'new' | 'reply';
        conversationId?: string | null;
        projectId?: string | null;
        busy?: boolean;
    }>(),
    {
        mode: 'new',
    },
);

const emit = defineEmits<{ sent: [id: string] }>();
const sendMessageForm = useInertiaPlusForm(
    { openable: false, minimumLoading: false },
    {
        projectId: '',
        id: '',
        text: '',
        model: {
            id: '',
            providerID: '',
            variant: undefined as string | undefined,
        },

        beforeSubmit(): { url: string; id: string } | undefined {
            if (!canSend.value || !selectedModel.value) return;
            if (editingMessageId.value && !props.conversationId) return;

            this.projectId = props.projectId ?? '';
            this.id ||= `msg_${Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
            this.model = {
                id: selectedModel.value.modelId,
                providerID: selectedModel.value.providerId,
                variant: selectedVariant.value,
            };
            const url =
                editingMessageId.value && props.conversationId
                    ? CodeController.editMessage({
                        conversationId: encodeURIComponent(
                            props.conversationId,
                        ),
                        messageId: encodeURIComponent(editingMessageId.value),
                    }).url
                    : props.conversationId
                        ? CodeController.sendMessage[
                            '/code/{conversationId}/messages'
                        ]({
                            conversationId: encodeURIComponent(
                                props.conversationId,
                            ),
                        }).url
                        : CodeController.sendMessage['/code']().url;

            return { url, id: this.id };
        },

        submit(): void {
            if (this.processing) return;

            const request = this.beforeSubmit();

            if (!request) return;

            this.post(request.url, {
                showProgress: false,
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    emit('sent', request.id);

                    if (editingMessageId.value) cancelEdit();
                    else this.reset('id', 'text');
                },
            });
        },
    },
);
const selectedModel = ref<PreferredModel>();
const selectedVariant = ref<string>();
const composerInput = ref<InstanceType<typeof InputGroupTextarea>>();
const editingMessageId = ref<string>();
let previousDraft = { id: '', text: '' };
const isReply = computed(() => props.mode === 'reply');
const availableModels = computed(() =>
    props.preferredModels.filter(
        (preferredModel) => preferredModel.metadata?.enabled === true,
    ),
);
const variants = computed(() => selectedModel.value?.metadata?.variants ?? []);
const modelPlaceholder = computed(() =>
    props.preferredModels.length
        ? 'No models available'
        : 'No preferred models',
);
const canSend = computed(() =>
    Boolean(
        (props.conversationId || props.projectId) &&
        sendMessageForm.text.trim() &&
        selectedModel.value &&
        !props.busy &&
        !sendMessageForm.processing,
    ),
);

watch(
    availableModels,
    (models) => {
        selectedModel.value =
            models.find(
                (preferredModel) =>
                    preferredModel.id === selectedModel.value?.id,
            ) ?? models[0];
    },
    { immediate: true },
);

watch(
    () => selectedModel.value?.id,
    () => {
        selectedVariant.value = undefined;
    },
);

watch(variants, (values) => {
    if (!values.includes(selectedVariant.value ?? '')) {
        selectedVariant.value = undefined;
    }
});

function selectModel(value: AcceptableValue): void {
    selectedModel.value = availableModels.value.find(
        (preferredModel) => preferredModel.id === value,
    );
}

function selectVariant(value: AcceptableValue): void {
    selectedVariant.value = typeof value === 'string' ? value : undefined;
}

async function editMessage(message: {
    id: string;
    text: string;
}): Promise<void> {
    if (sendMessageForm.processing || props.busy) return;
    if (!editingMessageId.value) {
        previousDraft = { id: sendMessageForm.id, text: sendMessageForm.text };
    }

    editingMessageId.value = message.id;
    sendMessageForm.id = '';
    sendMessageForm.text = message.text;
    sendMessageForm.clearErrors();
    await nextTick();
    const input = composerInput.value?.$el as HTMLTextAreaElement | undefined;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
}

function cancelEdit(): void {
    editingMessageId.value = undefined;
    sendMessageForm.id = previousDraft.id;
    sendMessageForm.text = previousDraft.text;
    sendMessageForm.clearErrors();
}

defineExpose({
    editMessage,
    processing: computed(() => sendMessageForm.processing),
    editing: computed(() => Boolean(editingMessageId.value)),
});

function onKeydown(event: KeyboardEvent): void {
    if (
        !isReply.value ||
        event.key !== 'Enter' ||
        event.shiftKey ||
        event.isComposing
    ) {
        return;
    }

    event.preventDefault();
    sendMessageForm.submit();
}

function onBackgroundKeydown(event: KeyboardEvent): void {
    if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.key.length !== 1
    ) {
        return;
    }

    const target = event.target;

    if (!(target instanceof HTMLElement) || target.isContentEditable) return;
    if (
        target.closest(
            'input, textarea, select, button, a, summary, [role="dialog"], [role="menu"], [role="listbox"], [role="combobox"], [role="textbox"]',
        )
    ) {
        return;
    }

    const input = composerInput.value?.$el as HTMLTextAreaElement | undefined;

    if (!input || input.disabled) return;

    event.preventDefault();
    input.focus({ preventScroll: true });
    input.setRangeText(
        event.key,
        input.value.length,
        input.value.length,
        'end',
    );
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

onMounted(() => document.addEventListener('keydown', onBackgroundKeydown));
onActivated(() => document.addEventListener('keydown', onBackgroundKeydown));
onDeactivated(() =>
    document.removeEventListener('keydown', onBackgroundKeydown),
);
onUnmounted(() => document.removeEventListener('keydown', onBackgroundKeydown));
</script>

<template>
    <div
        :class="[
            'relative z-10 bg-surface',
            isReply ? 'rounded-xl' : 'mb-4 rounded-2xl',
        ]">

        <!-- Message composer -->
        <InputGroup
            :class="[
                'bg-surface shadow-none',
                isReply ? 'rounded-xl' : 'rounded-2xl',
            ]">
            <InputGroupTextarea ref="composerInput" v-model="sendMessageForm.text" :disabled="sendMessageForm.processing" placeholder="Type here..." class="text-smm max-h-64 min-h-18 p-5" @keydown="onKeydown" />

            <InputGroupAddon
                align="block-end"
                :class="[
                    'justify-between px-3 pb-3',
                    !isReply && 'flex-wrap gap-2',
                ]">
                <div
                    :class="[
                        'flex items-center',
                        isReply ? 'gap-1' : 'flex-wrap gap-2',
                    ]">

                    <!-- Attach files -->
                    <Button
                        type="button"
                        variant="ghost"
                        :size="isReply ? 'icon-sm' : 'icon'"
                        :disabled="!isReply">
                        <Paperclip v-if="isReply" />
                        <Plus v-else />
                    </Button>

                    <div class="flex min-w-0 flex-wrap items-center gap-1">

                        <!-- Select model -->
                        <Select
                            :model-value="selectedModel?.id ?? ''"
                            :disabled="!availableModels.length"
                            @update:model-value="selectModel">
                            <SelectTrigger
                                size="sm"
                                class="max-w-64 border-transparent bg-transparent font-normal shadow-none">
                                <SelectValue :placeholder="modelPlaceholder" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem
                                    v-for="preferredModel in preferredModels"
                                    :key="preferredModel.id"
                                    :value="preferredModel.id"
                                    :disabled="
                                        preferredModel.metadata?.enabled !==
                                        true
                                    ">
                                    <span>{{ preferredModel.name }}</span>
                                </SelectItem>
                            </SelectContent>
                        </Select>

                        <!-- Select variant -->
                        <Select
                            v-if="variants.length"
                            :model-value="selectedVariant ?? ''"
                            @update:model-value="selectVariant">
                            <SelectTrigger
                                size="sm"
                                class="border-transparent bg-transparent font-normal text-foreground-muted shadow-none">
                                <SelectValue placeholder="Default variant" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem
                                    v-for="modelVariant in variants"
                                    :key="modelVariant"
                                    :value="modelVariant">
                                    {{ modelVariant }}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <!-- Send message -->
                <div class="flex items-center gap-1">

                    <!-- Cancel -->
                    <Button
                        v-if="editingMessageId"
                        type="button"
                        variant="ghost"
                        size="sm"
                        :disabled="sendMessageForm.processing"
                        @click="cancelEdit">
                        Cancel
                    </Button>

                    <!-- Send message -->
                    <Button
                        type="button"
                        :size="editingMessageId ? 'sm' : 'icon-sm'"
                        class="rounded-full"
                        :disabled="!canSend"
                        @click="sendMessageForm.submit">
                        <span v-if="editingMessageId">Save &amp; send</span>
                        <ArrowUp v-else />
                    </Button>
                </div>
            </InputGroupAddon>
        </InputGroup>
    </div>
    <p v-if="sendMessageForm.hasErrors" class="mt-2 text-xs text-destructive">
        {{ Object.values(sendMessageForm.errors)[0] }}
    </p>
</template>
