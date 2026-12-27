<script setup lang="ts">
import { onMounted, onUnmounted, reactive } from "vue";
import { Copy, File as FileIcon, Plus, Trash2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import { Button } from "lib-strata/ui/primitives/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "lib-strata/ui/primitives/context-menu";
import { Input } from "lib-strata/ui/primitives/input";
import { Field, FieldContent, FieldDescription, FieldLabel } from "lib-strata/ui/primitives/field";
import type { LibraryFile, StoredFile } from "@js/types/files";
import { deleteFile, listFiles, saveFile } from "@repositories/files-repository";
import { copyFile, dragFile, isImage } from "@services/file-service";

const library = reactive({
    files: [] as LibraryFile[],
    loading: true,
    saving: false,
    loadError: false,
    deleting: new Set<string>(),
    mounted: true,

    openPicker() {
        document
            .getElementById("chatgpt-automate-files")
            ?.click();
    },

    create(record: StoredFile): LibraryFile {
        const url = URL.createObjectURL(record.file);

        return {
            id: record.id,
            file: record.file,
            createdAt: record.createdAt,
            url: url,
            previewUrl: isImage(record.file) ? url : undefined,
            previewFailed: false,
        };
    },

    release(entry: LibraryFile) {
        URL.revokeObjectURL(entry.url);
    },

    async load() {
        library.loading = true;
        library.loadError = false;
        try {
            const records = await listFiles();

            if (library.mounted) {
                library.files.forEach(library.release);

                library.files = records.map(library.create);
            }
        } catch {
            library.loadError = true;
        } finally {
            library.loading = false;
        }
    },

    async add(selectedFiles: File[]) {
        if (library.loading || library.saving || library.loadError) {
            toast.error("Wait for file storage to be ready, then add your files again.");

            return;
        }

        library.saving = true;
        try {

            // Store one original at a time without a count, size, type or duplicate filter.
            for (const file of selectedFiles) {
                const record = await saveFile(file);

                if (library.mounted) {
                    library.files.push(library.create(record));
                }
            }
        } catch {
            toast.error("Could not save all files. Saved files are shown; check available storage and retry the remaining files.");
        } finally {
            library.saving = false;
        }
    },

    select(event: Event) {
        const input = event.currentTarget as HTMLInputElement;
        const selectedFiles = Array.from(input.files ?? []);

        input.value = "";
        void library.add(selectedFiles);
    },

    async copy(entry: LibraryFile) {
        try {
            await copyFile(entry.file);
            toast.success("Copied to clipboard");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not copy this file. Try dragging it instead.");
        }
    },

    async remove(entry: LibraryFile) {
        library.deleting.add(entry.id);

        try {
            await deleteFile(entry.id);

            library.files = library.files.filter(function (file) { return (file.id !== entry.id); });

            library.release(entry);
        } catch {
            toast.error("Could not delete this file. Please try again.");
        } finally {
            library.deleting.delete(entry.id);
        }
    },
});

const drag = reactive({
    depth: 0,
    internal: false,

    enter(event: DragEvent) {
        if (!drag.internal && event.dataTransfer?.types.includes("Files")) {
            drag.depth += 1;
        }
    },

    leave() {
        drag.depth = Math.max(0, drag.depth - 1);
    },

    drop(event: DragEvent) {
        drag.depth = 0;

        if (!drag.internal) {
            void library.add(Array.from(event.dataTransfer?.files ?? []));
        }
    },

    start(event: DragEvent, entry: LibraryFile) {
        drag.internal = true;
        drag.depth = 0;

        dragFile(event, entry.file, entry.url);
    },
});

onMounted(library.load);
onUnmounted(function () {
    library.mounted = false;

    library.files.forEach(library.release);
});
</script>

<template>

    <!-- Files -->
    <Field orientation="vertical" :data-invalid="library.loadError">
        <FieldContent class="grid grid-cols-[1fr_auto] items-center gap-2">
            <FieldLabel for="chatgpt-automate-files">Files</FieldLabel>
            <div>

                <!-- Add Files -->
                <Button type="button" variant="outline" size="sm" :loading="library.saving" :disabled="library.loading || library.saving || library.loadError" @click.passive="library.openPicker">
                    <Plus class="size-4" />
                    <span>Add Files</span>
                </Button>
            </div>

            <!-- File Picker -->
            <Input
                id="chatgpt-automate-files"
                type="file"
                class="hidden"
                multiple
                @change="library.select" />

            <div
                class="col-span-full min-w-0 rounded-md border border-dashed p-3 transition-colors"
                :class="drag.depth > 0 ? 'border-ring bg-accent/20' : 'border-border'"
                :aria-busy="library.loading || library.saving"
                @dragenter.prevent="drag.enter"
                @dragover.prevent
                @dragleave.prevent="drag.leave"
                @drop.prevent.stop="drag.drop">
                <p v-if="library.loading" class="py-4 text-center text-sm text-foreground-muted" role="status">Loading files…</p>
                <div v-else-if="library.loadError" class="grid justify-items-center gap-2 py-2">
                    <p class="text-center text-sm text-foreground-muted" role="alert">Could not load your saved files.</p>

                    <!-- Retry -->
                    <Button type="button" variant="outline" size="sm" @click.passive="library.load">
                        <span>Retry</span>
                    </Button>
                </div>

                <p v-else-if="!library.files.length" class="py-4 text-center text-sm text-foreground-muted">Drop files here or add them above.</p>
                <div v-else class="grid max-h-64 grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2 overflow-y-auto">

                    <!-- File -->
                    <ContextMenu v-for="entry in library.files" :key="entry.id">
                        <ContextMenuTrigger as-child>

                            <!-- File -->
                            <Button type="button" variant="outline" size="default" class="block h-auto min-w-0 cursor-grab p-0 overflow-hidden rounded-md border border-border bg-background text-left outline-none hover:bg-accent/20 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing disabled:opacity-50" draggable="true" :disabled="library.deleting.has(entry.id)" :title="entry.file.name" :aria-label="`File: ${entry.file.name}`" @dragstart="drag.start($event, entry)" @dragend="drag.internal = false">
                                <span class="sr-only">File</span>
                                <div class="flex aspect-square items-center justify-center overflow-hidden bg-accent/10">
                                    <img v-if="entry.previewUrl && !entry.previewFailed" :src="entry.previewUrl" :alt="entry.file.name" class="size-full object-contain" draggable="false" loading="lazy" @error="entry.previewFailed = true">
                                    <FileIcon v-else class="size-8 text-foreground-muted" aria-hidden="true" />
                                </div>
                                <span class="block truncate px-2 py-1.5 text-xs">{{ entry.file.name }}</span>
                            </Button>
                        </ContextMenuTrigger>

                        <ContextMenuContent class="w-36">

                            <!-- Labels -->
                            <ContextMenuLabelContainer>

                                <!-- Label -->
                                <ContextMenuLabel>
                                    <FileIcon />
                                    <span>{{ entry.file.name }}</span>
                                </ContextMenuLabel>
                            </ContextMenuLabelContainer>

                            <!-- Separator -->
                            <ContextMenuSeparator />

                            <!-- Copy -->
                            <ContextMenuItem :disabled="library.deleting.has(entry.id)" @select="library.copy(entry)">
                                <Copy />
                                <span>Copy</span>
                            </ContextMenuItem>

                            <!-- Delete -->
                            <ContextMenuItem variant="destructive" :disabled="library.deleting.has(entry.id)" @select="library.remove(entry)">
                                <Trash2 />
                                <span>Delete</span>
                            </ContextMenuItem>
                        </ContextMenuContent>
                    </ContextMenu>
                </div>
            </div>

            <FieldDescription class="col-span-full text-xs text-foreground-muted">Saved on this device. Drag into ChatGPT, or right-click to copy or delete.</FieldDescription>
        </FieldContent>
    </Field>
</template>

<style></style>
