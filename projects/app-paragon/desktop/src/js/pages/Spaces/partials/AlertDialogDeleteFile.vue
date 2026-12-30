<script setup lang="ts">
import { Trash2, X } from "@lucide/vue";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import { files } from "@/lib/file-actions";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/primitives/alert-dialog";
import { Button } from "@/components/primitives/button";
</script>

<template>

    <!-- Move the selection and its contents to macOS Trash? -->
    <AlertDialog
        :open="files.trash.length > 0"
        :dismissible="!files.processing"
        :processing="files.processing"
        @update:open="open => { if (!files.processing) {
            if (!open) files.trash = [];
        } }">
        <AlertDialogContent v-bind="$attrs">
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="w-full gap-1 whitespace-nowrap">
                    <span class="shrink-0">Delete</span>

                    <!-- File name -->
                    <TruncateMiddle class="min-w-0 w-fit" optimize>{{ files.trash.length === 1 ? files.trash[0].split('/').at(-1) : files.trash.length + ' items' }}?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>Move the selection and its contents to macOS Trash?</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="files.sendToTrash()">
                    <Button type="button" variant="destructive" size="default" :loading="files.processing" title="Delete" aria-label="Delete">
                        <Trash2 />
                        <span>Delete</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" :disabled="files.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
