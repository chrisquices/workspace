<script setup lang="ts">
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";

const props = defineProps<{
    errors: string[]
    description: string
}>();

const open = defineModel<boolean>("open", {
    required: true,
});
</script>

<template>

    <!-- Errors -->
    <AlertDialog
        v-model:open="open">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Errors</AlertDialogTitle>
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
                <AlertDialogAction type="button" variant="primary" class="mt-2 sm:mt-0">Close</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
