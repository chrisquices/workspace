<script setup lang="ts">
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { X } from "@lucide/vue";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";

const props = defineProps<{
    open: boolean
    errors: string[]
    description: string
}>();

const emit = defineEmits<{ "update:open": [open: boolean] }>();
</script>

<template>

    <!-- Errors -->
    <AlertDialog
        :open="props.open"
        :dismissible="true"
        :processing="false"
        @update:open="emit('update:open', $event)">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle>

                    <!-- Errors -->
                    <TruncateMiddle class="min-w-0 max-w-full w-auto" optimize>Errors</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription as-child>
                    <div>
                        <p>{{ props.description }}</p>
                        <ul class="mt-2 max-h-[50vh] list-disc space-y-2 overflow-y-auto pl-5 text-left text-foreground [overflow-wrap:anywhere]">
                            <li v-for="(error, index) in props.errors" :key="index">{{ error }}</li>
                        </ul>
                    </div>
                </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Close -->
                <AlertDialogAction type="button" variant="primary" class="mt-2 sm:mt-0">
                    <X />
                    Close
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
