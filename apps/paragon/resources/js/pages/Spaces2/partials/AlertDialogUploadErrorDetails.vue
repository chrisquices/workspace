<script setup lang="ts">
import { computed, reactive, useTemplateRef } from "vue";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";

const props = defineProps<{
    open: boolean
    errors: string[]
    description: string
}>();

const emit = defineEmits<{ "update:open": [value: boolean] }>();

const open = computed({
    get: function () { return props.open; },

    set: function (value) { emit("update:open", value); },
});
const alertDialogAction = useTemplateRef<InstanceType<typeof AlertDialogAction>>("alertDialogAction");
const dialogFocus = reactive({
    focusClose(): void {
        alertDialogAction.value?.$el?.focus({
            preventScroll: true,
        });
    },
});
</script>

<template>

    <!-- Errors -->
    <AlertDialog
        v-model:open="open">
        <AlertDialogContent @open-auto-focus="dialogFocus.focusClose">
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
                <AlertDialogAction ref="alertDialogAction" type="button" variant="primary" class="mt-2 sm:mt-0">Close</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
