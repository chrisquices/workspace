<script setup lang="ts">
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";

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
                <AlertDialogDescription>{{ props.description }}</AlertDialogDescription>
            </AlertDialogHeader>

            <ul class="max-h-[50vh] list-disc space-y-2 overflow-y-auto pl-5 text-sm [overflow-wrap:anywhere]">
                <li v-for="(error, index) in props.errors" :key="index">{{ error }}</li>
            </ul>

            <AlertDialogFooter>
                <AlertDialogCancel type="button" variant="primary">Close</AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
