<script setup lang="ts">
import { Search, X } from "@lucide/vue";
import { router, usePage } from "@inertiajs/vue3";
import { computed, onBeforeUnmount, reactive, useTemplateRef, watch } from "vue";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Form } from "workspace-packages/ui/form";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "workspace-packages/ui/input-group";
import { queryParams } from "@/wayfinder";

const props = defineProps<{
    url: string
    search: string
}>();

const searchInput = useTemplateRef<InstanceType<typeof InputGroupInput>>("searchInput");
const searchShortcut = reactive({
    focus(event: KeyboardEvent): void {
        if (event.target instanceof Element
            && event.target.closest("[role=\"dialog\"], [role=\"alertdialog\"], [role=\"menu\"]")) {
            return;
        }

        const input = searchInput.value?.$el;

        if (!(input instanceof HTMLInputElement)) return;

        event.preventDefault();
        input.focus();
        input.select();
    },
});

const searchItems = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: true,
        minimumLoadingDuration: 3000,
    },
    form: {
        searchQuery: props.search,

        handleSubmit(searchQuery?: string): void {
            if (this.processing) return;

            searchQuery ??= this.searchQuery;
            this.searchQuery = searchQuery.trim();

            searchControl.delay.stop();

            if (this.searchQuery === props.search) return;

            this.transform(function (data) {
                return {
                    search: data.searchQuery,
                };
            });
            this.submit();
        },

        submit(): void {
            this.get(props.url + queryParams({
                mergeQuery: {
                    search: null,
                },
            }), {
                only: ["items", "filters"],
                preserveState: true,
                preserveScroll: true,
                replace: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
const searchControl = reactive({
    page: usePage(),

    delay: useTimeoutFn(
        function () {
            searchControl.submit();
        },
        300,
        {
            immediate: false,
        },
    ),

    cancel(): void {
        searchControl.delay.stop();
        searchItems.cancel();
    },

    submit(query: string = searchItems.searchQuery): void {
        searchItems.searchQuery = query;

        searchControl.delay.stop();

        if (searchItems.processing) {
            searchControl.delay.start();

            return;
        }

        searchItems.handleSubmit();
    },
});

watch(
    function () {
        return searchItems.searchQuery;
    },
    function (query) {
        searchControl.delay.stop();

        if (query.trim() !== props.search || searchItems.processing) {
            searchControl.delay.start();
        }

        searchItems.cancel();
    },
    {
        flush: "sync",
    },
);

watch(
    [
        function () { return searchControl.page.url; },
        function () { return props.search; },
    ],
    function () {
        searchItems.searchQuery = props.search;

        searchControl.delay.stop();
    },
);

onBeforeUnmount(router.on(
    "before",
    function (event) {
        const visit = event.detail.visit;

        // Prefetches and background refreshes do not navigate away from the current view.
        if (visit.prefetch || (visit.async && visit.url.href === new URL(searchControl.page.url, visit.url).href)) {
            return;
        }

        searchControl.cancel();
    },
));
onBeforeUnmount(router.on("clientVisit", searchControl.cancel));
useEventListener("popstate", searchControl.cancel);
useEventListener("pagehide", searchControl.cancel);
onBeforeUnmount(searchControl.cancel);

defineExpose({
    focus: searchShortcut.focus,
    loading: computed(function () {
        return searchControl.delay.isPending || searchItems.processing;
    }),
    submit: searchControl.submit,
});
</script>

<template>

    <!-- File search -->
    <Form class="ml-auto w-64" @submit.prevent="searchControl.submit()">
        <InputGroup class="border-none">
            <InputGroupAddon>
                <Search />
            </InputGroupAddon>

            <InputGroupInput
                ref="searchInput"
                id="space-search"
                type="search"
                class="[&::-webkit-search-cancel-button]:hidden"
                v-model="searchItems.searchQuery"
                placeholder="Search items..."
                aria-label="Search items"
                @keydown.esc.prevent="searchControl.submit('')" />

            <InputGroupAddon v-if="searchItems.searchQuery || props.search" align="inline-end">

                <!-- Clear search -->
                <InputGroupButton type="button" size="icon-xs" title="Clear search" aria-label="Clear search" @click.exact="searchControl.submit('')">
                    <X />
                    <span class="sr-only">Clear search</span>
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>
    </Form>
</template>

<style></style>
