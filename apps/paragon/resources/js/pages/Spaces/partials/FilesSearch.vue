<script setup lang="ts">
import { Search, X } from "@lucide/vue";
import { router, usePage } from "@inertiajs/vue3";
import { ComboboxInput } from "reka-ui";
import { computed, onBeforeUnmount, reactive, useTemplateRef, watch } from "vue";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Combobox, ComboboxAnchor, ComboboxEmpty, ComboboxItem, ComboboxList, ComboboxViewport } from "workspace-packages/ui/combobox";
import { Form } from "workspace-packages/ui/form";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "workspace-packages/ui/input-group";
import { queryParams } from "@/wayfinder";

const props = defineProps<{
    isEnabled: boolean
    url: string
    search: string
    tagSuggestions: string[]
    selectedTags: string[]
}>();
const emit = defineEmits<{
    "update:selectedTags": [tags: string[]]
}>();

const searchInput = useTemplateRef<InstanceType<typeof InputGroupInput>>("searchInput");

const searchItems = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: true,
        minimumLoadingDuration: 1200,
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

    focus(): void {
        const input = searchInput.value?.$el;

        if (!(input instanceof HTMLInputElement)) return;

        input.focus();
        input.select();
    },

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

// region --- Tag Suggestions ------------------------------------------------------------------------------------------
const tagSuggestions = reactive({
    isOpen: false,
    available: computed(function () {
        return props.tagSuggestions.filter(function (tag) {
            return !props.selectedTags.includes(tag);
        });
    }),

    updateSelected(value: unknown): void {
        if (!Array.isArray(value)) return;

        emit("update:selectedTags", value.filter(function (tag): tag is string {
            return typeof tag === "string";
        }));
    },

    escape(event: KeyboardEvent): void {
        if (event.isComposing) return;

        event.preventDefault();

        if (tagSuggestions.isOpen) {
            tagSuggestions.isOpen = false;

            return;
        }

        searchControl.submit("");
    },
});

watch(
    function () { return props.isEnabled; },
    function (isEnabled) {
        if (!isEnabled) tagSuggestions.isOpen = false;
    },
);
// endregion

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
    focus: searchControl.focus,
    loading: computed(function () {
        return searchControl.delay.isPending || searchItems.processing;
    }),
    submit: searchControl.submit,
});
</script>

<template>

    <!-- File search -->
    <Form class="w-64 max-w-full" @submit.prevent="searchControl.submit()">
        <Combobox
            v-model:open="tagSuggestions.isOpen"
            :model-value="props.selectedTags"
            multiple
            open-on-focus
            open-on-click
            :reset-search-term-on-blur="false"
            :reset-search-term-on-select="false"
            @update:model-value="tagSuggestions.updateSelected">
            <ComboboxAnchor as-child>
                <InputGroup size="sm" class="border-none">
                    <InputGroupAddon>
                        <Search />
                    </InputGroupAddon>

                    <ComboboxInput v-model="searchItems.searchQuery" as-child>
                        <InputGroupInput
                            ref="searchInput"
                            id="space-search"
                            type="search"
                            class="[&::-webkit-search-cancel-button]:hidden"
                            :model-value="searchItems.searchQuery"
                            placeholder="Search items..."
                            aria-label="Search items"
                            @keydown.esc="tagSuggestions.escape" />
                    </ComboboxInput>

                    <InputGroupAddon v-if="searchItems.searchQuery || props.search" align="inline-end">

                        <!-- Clear search -->
                        <InputGroupButton type="button" size="icon-xs" title="Clear search" aria-label="Clear search" @click.exact="searchControl.submit('')">
                            <X />
                            <span class="sr-only">Clear search</span>
                        </InputGroupButton>
                    </InputGroupAddon>
                </InputGroup>
            </ComboboxAnchor>

            <ComboboxList aria-label="Tag Suggestions">
                <ComboboxViewport>
                    <ComboboxEmpty>No matching tags</ComboboxEmpty>

                    <!-- Tag suggestion -->
                    <ComboboxItem v-for="tag in tagSuggestions.available" :key="tag" :value="tag">
                        <span>{{ tag }}</span>
                    </ComboboxItem>
                </ComboboxViewport>
            </ComboboxList>
        </Combobox>
    </Form>
</template>

<style></style>
