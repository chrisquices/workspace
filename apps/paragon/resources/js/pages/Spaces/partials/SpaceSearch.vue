<script setup lang="ts">
import { blockedHotkeys } from "@/pages/Spaces/space-navigation";
import { Search, X } from "@lucide/vue";
import { router, usePage } from "@inertiajs/vue3";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { onBeforeUnmount, reactive, useTemplateRef, watch } from "vue";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { Form } from "workspace-packages/ui/form";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "workspace-packages/ui/input-group";
import { queryParams } from "@/wayfinder";

const props = defineProps<{
    search: string
    local?: boolean
}>();

const emit = defineEmits<{
    "exit": []
    "update:search": [value: string]
}>();

const inputGroupInput = useTemplateRef<InstanceType<typeof InputGroupInput>>("inputGroupInput");
const search = reactive({
    page: usePage(),
    query: props.search,
    cancelRequest: undefined as (() => void) | undefined,

    delay: useTimeoutFn(function (): void { search.submit(); }, 300, {
        immediate: false,
    }),

    submit(value: string = search.query): void {
        search.delay.stop();

        search.query = value;

        if (props.local) {
            emit("update:search", value);

            return;
        }

        search.cancelRequest?.();

        const query = value.trim();

        if (query === props.search) return;

        const params = queryParams({
            mergeQuery: {
                search: query || null,
            },
        });
        let cancel: (() => void) | undefined;

        router.get(window.location.pathname + params, {}, {
            only: ["items", "filters"],
            preserveState: true,
            preserveScroll: true,
            replace: true,

            onCancelToken: function (token) {
                cancel = token.cancel;
                search.cancelRequest = cancel;
            },

            onFinish: function () {
                if (search.cancelRequest === cancel) {
                    search.cancelRequest = undefined;
                }
            },

            onError: toastFirstValidationError,
        });
    },

    update(value: string | number): void {
        if (props.local) {
            return search.submit(String(value));
        }

        search.query = String(value);

        search.cancelRequest?.();
        search.delay.start();
    },

    exit(): void {
        search.submit("");
        emit("exit");
    },
});

watch(
    [function () { return (props.search); }, function () { return (search.page.url); }],
    function () {
        if (!search.delay.isPending && search.query.trim() !== props.search) {
            search.query = props.search;
        }
    },
);

onBeforeUnmount(router.on(
    "before",
    function ({ detail }) {
        if (!detail.visit.prefetch && !detail.visit.async) {
            search.delay.stop();
        }
    },
));
useEventListener("popstate", search.delay.stop);
onBeforeUnmount(function () { return (search.cancelRequest?.()); });

defineExpose({
    clear(): void {
        search.submit("");
    },

    focus(): void {
        const input = inputGroupInput.value?.$el;

        if (!(input instanceof HTMLInputElement)) return;

        input.focus();
        input.select();
    },
});
</script>

<template>

    <!-- Search items -->
    <Form class="w-64 min-w-0" :data-block-hotkeys="blockedHotkeys.search" role="search" @submit.prevent="search.submit()">
        <InputGroup size="sm">
            <InputGroupAddon>
                <Search aria-hidden="true" />
            </InputGroupAddon>

            <InputGroupInput
                ref="inputGroupInput"
                type="search"
                class="[&::-webkit-search-cancel-button]:hidden"
                :model-value="search.query"
                placeholder="Search items…"
                maxlength="255"
                aria-label="Search items"
                @update:model-value="search.update"
                @keydown.esc.exact.stop.prevent="search.exit()" />

            <InputGroupAddon v-if="search.query" align="inline-end">

                <!-- Clear search -->
                <InputGroupButton type="button" size="icon-sm" aria-label="Clear search" @click.exact="search.submit('')">
                    <X aria-hidden="true" />
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>
    </Form>
</template>

<style></style>
