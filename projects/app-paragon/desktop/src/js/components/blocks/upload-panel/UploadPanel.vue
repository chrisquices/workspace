<script setup lang="ts">
import { Check, ChevronsUpDown, Info, X } from "@lucide/vue";
import { computed, reactive } from "vue";
import { Button } from "@/components/primitives/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/primitives/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/primitives/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import { Spinner } from "@/components/primitives/spinner";
import UploadQueue from "@/components/blocks/upload-panel/UploadQueue.vue";
import type { UploadFile } from "@/components/blocks/upload-panel/types";

// region --- Upload Panel ---------------------------------------------------------------------------------------------
const props = defineProps<{
    files: readonly UploadFile[]
    remainingTime?: string
}>();

const emit = defineEmits<{
    cancel: [id: string]
    retry: [id: string]
}>();

const panel = reactive({
    expanded: true,
    filter: "all",

    filters: [
        {
            value: "all",
            label: "All Uploads",
        },
        {
            value: "failed",
            label: "Failed",
        },
        {
            value: "queued",
            label: "Queued",
        },
        {
            value: "uploading",
            label: "Uploading",
        },
        {
            value: "completed",
            label: "Completed",
        },
    ] as const,

    close(): void {
        panel.expanded = false;
    },
});

const filterCounts = computed(function () {
    const counts = {
        all: props.files.length,
        queued: 0,
        uploading: 0,
        failed: 0,
        completed: 0,
    };

    for (const file of props.files) counts[file.state]++;

    return counts;
});
const filterLabel = computed(function () {
    return panel.filters.find(function (option) {
        return option.value === panel.filter;
    })?.label ?? "All Uploads";
});
const filteredFiles = computed(function () {
    return panel.filter === "all"
        ? props.files
        : props.files.filter(function (file) {
                return file.state === panel.filter;
            });
});
const totalCount = computed(function () {
    return props.files.length;
});
const completedCount = computed(function () {
    return props.files.filter(function (file) {
        return file.state === "completed";
    }).length;
});
const uploadingFiles = computed(function () {
    return props.files.filter(function (file) {
        return file.state === "uploading";
    });
});
const summary = computed(function () {
    return `${uploadingFiles.value.length ? "Uploading" : "Uploaded"} ${completedCount.value}/${totalCount.value}`;
});
const hasPendingUploads = computed(function () {
    return filterCounts.value.queued + filterCounts.value.uploading > 0;
});
const hasFailedUploads = computed(function () {
    return !hasPendingUploads.value && filterCounts.value.failed > 0;
});
const statusText = computed(function () {
    if (hasPendingUploads.value) {
        return props.remainingTime || "Uploading your files…";
    }

    if (hasFailedUploads.value) {
        const count = filterCounts.value.failed;

        return `${count} file${count === 1 ? "" : "s"} failed to upload`;
    }

    return totalCount.value ? "All files uploaded successfully" : "No uploads to show";
});
// endregion

const statusIcon = computed(function () {
    if (hasPendingUploads.value) return Spinner;

    return hasFailedUploads.value ? Info : Check;
});
</script>

<template>

    <!-- Uploads -->
    <Card class="fixed inset-x-10 bottom-2 z-overlay gap-0 overflow-hidden bg-popover solid-surface noise-texture py-0 shadow-xl rounded-b-none rounded-t-3xl sm:left-auto sm:w-96" data-slot="upload-panel" role="region">
        <CardHeader class="sr-only">
            <CardTitle>Uploads</CardTitle>
        </CardHeader>

        <CardContent class="p-0">

            <!-- Upload status -->
            <Collapsible class="flex flex-col" v-model:open="panel.expanded">
                <CollapsibleTrigger as-child>

                    <!-- Upload status -->
                    <Button type="button" variant="secondary" size="lg" class="order-2 border-0 rounded-none bg-popover! solid-surface noise-texture">
                        <component :is="statusIcon" class="text-primary motion-reduce:animate-none" />
                        <span class="sr-only">Upload status</span>
                        <span class="min-w-0 flex-1 text-left flex gap-3 items-center">
                            <span class="block truncate text-sm font-medium">{{ summary }}</span>
                            <span :class="[
                                'block truncate text-sm font-normal',
                                hasFailedUploads ? 'text-destructive' : 'text-foreground-muted',
                            ]">
                                {{ statusText }}
                            </span>
                        </span>
                    </Button>
                </CollapsibleTrigger>

                <CollapsibleContent class="motion-reduce:animate-none">
                    <div class="flex h-[min(60dvh,32rem)] flex-col">
                        <div class="flex shrink-0 items-center justify-between gap-3 border-b border-border-faint h-header-height px-4">

                            <!-- Filter uploads -->
                            <DropdownMenu>
                                <DropdownMenuTrigger as-child>

                                    <!-- Filter uploads -->
                                    <Button type="button" variant="ghost" size="default" class="min-w-32 justify-between">
                                        <ChevronsUpDown class="order-last" />
                                        <span class="sr-only">Filter uploads</span>
                                        <span>{{ filterLabel }}</span>
                                    </Button>
                                </DropdownMenuTrigger>

                                <DropdownMenuContent align="start">

                                    <!-- Filter by upload status -->
                                    <DropdownMenuRadioGroup v-model="panel.filter">
                                        <DropdownMenuRadioItem v-for="option in panel.filters" :key="option.value" :value="option.value">{{ option.label }} ({{ filterCounts[option.value] }})</DropdownMenuRadioItem>
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            <!-- Close upload panel -->
                            <Button type="button" variant="ghost" size="icon" @click.exact="panel.close">
                                <X />
                                <span class="sr-only">Close upload panel</span>
                            </Button>
                        </div>

                        <UploadQueue
                            :files="filteredFiles"
                            @cancel="emit('cancel', $event)"
                            @retry="emit('retry', $event)" />
                    </div>
                </CollapsibleContent>
            </Collapsible>
        </CardContent>
    </Card>
</template>

<style></style>
