<script setup lang="ts">
import { X } from "@lucide/vue";
import { onBeforeUnmount, reactive, toRef, useTemplateRef, watch } from "vue";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Input } from "workspace-packages/ui/input";
import { index as libraryIndex, trash as libraryTrash } from "@/actions/App/Http/Controllers/LibraryController";

const props = defineProps<{
    search: string;
    isTrash: boolean;
}>();

// region --- Search Items ---------------------------------------------------------------------------------------------
const searchInput = useTemplateRef<InstanceType<typeof Input>>("searchInput");

useEventListener("keydown", function (event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.shiftKey) return;
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "f") return;

    if (event.target instanceof Element
        && event.target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;

    const input = searchInput.value?.$el;

    if (!(input instanceof HTMLInputElement)) return;

    event.preventDefault();
    input.focus();
    input.select();
});

const searchItems = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        searchQuery: props.search,

        handleSubmit(searchQuery: string = this.searchQuery): void {
            if (this.processing) return;

            this.searchQuery = searchQuery.trim();
            search.delay.stop();

            if (this.searchQuery === props.search) return;

            this.transform(function (data) {
                return {
                    search: data.searchQuery,
                };
            });
            this.submit();
        },

        submit(): void {
            const route = props.isTrash ? libraryTrash : libraryIndex;

            this.get(route.url({
                mergeQuery: {
                    search: null,
                },
            }), {
                only: ["items", "search"],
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

const search = reactive({
    delay: useTimeoutFn(function () {
        search.submit();
    }, 300, {immediate: false}),

    submit(query: string = searchItems.searchQuery): void {
        searchItems.searchQuery = query;
        search.delay.stop();

        // Inertia cannot cancel a response that is already being applied.
        if (searchItems.processing) {
            search.delay.start();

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
        search.delay.stop();

        if (query.trim() !== props.search || searchItems.processing) search.delay.start();

        searchItems.cancel();
    },
    {flush: "sync"},
);

watch(
    function () {
        return props.search;
    },
    function (query) {
        if (searchItems.processing || search.delay.isPending) return;

        searchItems.searchQuery = query;
    },
);

onBeforeUnmount(function () {
    search.delay.stop();
    searchItems.cancel();
});

defineExpose({
    processing: toRef(searchItems, "processing"),
    submit: search.submit,
});
// endregion
</script>

<template>
    <!-- Search items -->
    <form class="flex items-center gap-2" @submit.prevent="search.submit()">
        <Input
            id="library-search"
            ref="searchInput"
            type="search"
            v-model="searchItems.searchQuery"
            placeholder="Search items..."
            aria-label="Search items"
            @keydown.esc.prevent="search.submit('')" />

        <!-- Clear search -->
        <Button v-if="searchItems.searchQuery || props.search" type="button" variant="ghost" size="icon-xs" title="Clear search" aria-label="Clear search" @click.exact="search.submit('')">
            <X />
            <span class="sr-only">Clear search</span>
        </Button>
    </form>
</template>
