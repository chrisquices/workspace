<script setup lang="ts">
import { reactive } from "vue";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import { X } from "@lucide/vue";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/primitives/alert-dialog";

const uploadErrorDetails = reactive({
    open: false,
    description: "",
    errors: [] as string[],
});

defineExpose({
    show(data: Pick<typeof uploadErrorDetails, "description" | "errors">): void {
        uploadErrorDetails.description = data.description;
        uploadErrorDetails.errors = data.errors;
        uploadErrorDetails.open = true;
    },
});
</script>

<template>

    <!-- Errors -->
    <AlertDialog
        v-model:open="uploadErrorDetails.open"
        :dismissible="true"
        :processing="false">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle>

                    <!-- Errors -->
                    <TruncateMiddle class="min-w-0 max-w-full w-auto" optimize>Errors</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription as-child>
                    <div>
                        <p>{{ uploadErrorDetails.description }}</p>
                        <ul class="mt-2 max-h-[50vh] list-disc space-y-2 overflow-y-auto pl-5 text-left text-foreground [overflow-wrap:anywhere]">
                            <li v-for="(error, index) in uploadErrorDetails.errors" :key="index">{{ error }}</li>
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
