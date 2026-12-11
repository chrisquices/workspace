<script setup lang="ts">
import { blockedHotkeys } from "@/pages/Spaces/space-navigation";
import { Search, X } from "@lucide/vue";
import { router, usePage } from "@inertiajs/vue3";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { onBeforeUnmount, ref, useTemplateRef, watch } from "vue";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { Form } from "workspace-packages/ui/form";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "workspace-packages/ui/input-group";
import { queryParams } from "@/wayfinder";

const props = defineProps<{
    search: string
}>();

const emit = defineEmits<{ exit: [] }>();

const inputGroupInput = useTemplateRef<InstanceType<typeof InputGroupInput>>("inputGroupInput");
const page = usePage();
const query = ref(props.search);
let cancelRequest: (() => void) | undefined;
const delay = useTimeoutFn(function () { return (submit()); }, 300, {
    immediate: false,
});

function submit(value = query.value): void {
    delay.stop();

    query.value = value.trim();

    cancelRequest?.();

    if (query.value === props.search) return;

    const params = queryParams({
        mergeQuery: {
            search: query.value || null,
        },
    });

    router.get(window.location.pathname + params, {}, {
        only: ["items", "filters"],
        preserveState: true,
        preserveScroll: true,
        replace: true,

        onCancelToken: function (token) { cancelRequest = token.cancel; },

        onFinish: function () { cancelRequest = undefined; },

        onError: toastFirstValidationError,
    });
}

function update(value: string | number): void {
    query.value = String(value);

    cancelRequest?.();
    delay.start();
}

watch(
    [function () { return (props.search); }, function () { return (page.url); }],
    function () {
        if (!delay.isPending.value) {
            query.value = props.search;
        }
    },
);

onBeforeUnmount(router.on(
    "before",
    function ({ detail }) {
        if (!detail.visit.prefetch && !detail.visit.async) {
            delay.stop();
        }
    },
));
useEventListener("popstate", delay.stop);
onBeforeUnmount(function () { return (cancelRequest?.()); });

function exitSearch(): void {
    submit("");
    emit("exit");
}

defineExpose({
    focus(): void {
        const input = inputGroupInput.value?.$el;

        if (!(input instanceof HTMLInputElement)) return;

        input.focus();
        input.select();
    },
});
</script>

<template>
    <Form class="w-64 min-w-0" :data-block-hotkeys="blockedHotkeys.search" role="search" @submit.prevent="submit()">
        <InputGroup size="sm">
            <InputGroupAddon>
                <Search aria-hidden="true" />
            </InputGroupAddon>

            <InputGroupInput
                ref="inputGroupInput"
                type="search"
                class="[&::-webkit-search-cancel-button]:hidden"
                :model-value="query"
                placeholder="Search items…"
                maxlength="255"
                aria-label="Search items"
                @update:model-value="update"
                @keydown.esc.exact.stop.prevent="exitSearch()" />

            <InputGroupAddon v-if="query" align="inline-end">
                <InputGroupButton type="button" size="icon-xs" aria-label="Clear search" @click.exact="submit('')">
                    <X aria-hidden="true" />
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>
    </Form>
</template>

<style></style>
