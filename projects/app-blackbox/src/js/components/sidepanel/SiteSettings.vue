<script setup lang="ts">
import { reactive } from "vue";
import { Button } from "lib-strata/ui/primitives/button";
import { Field, FieldContent, FieldLabel } from "lib-strata/ui/primitives/field";
import { Switch } from "lib-strata/ui/primitives/switch";
import type { useSiteSettings } from "@composables/useSiteSettings";

const props = defineProps<{
    rows: ReturnType<typeof useSiteSettings>
}>();

const preferences = reactive({
    retry(row: (typeof props.rows)[string]) {
        if (row.setting.ready) {
            return row.setting.set(row.setting.value);
        }

        return row.setting.get();
    },
});
</script>

<template>
    <div class="grid gap-3">
        <div v-for="row in props.rows" :key="row.key">

            <!-- Site Preference -->
            <Field orientation="horizontal" :data-invalid="Boolean(row.setting.error)">
                <FieldContent>
                    <FieldLabel :for="row.key">{{ row.label }}</FieldLabel>
                </FieldContent>

                <!-- Toggle Preference -->
                <Switch :id="row.key" :model-value="row.setting.value" :disabled="!row.setting.ready || row.setting.saving" @update:model-value="row.setting.set" />
            </Field>

            <div v-if="row.setting.error" role="alert">
                {{ row.setting.error }}

                <!-- Retry -->
                <Button type="button" variant="ghost" size="sm" @click.passive="preferences.retry(row)">
                    <span>Retry</span>
                </Button>
            </div>
        </div>
    </div>
</template>

<style></style>
