<script setup lang="ts">
import {Button} from 'workspace-packages/ui/button'
import {Field, FieldLabel} from 'workspace-packages/ui/field'
import {Switch} from 'workspace-packages/ui/switch'
import type {useSiteSettings} from '@composables/useSiteSettings'

defineProps<{rows: ReturnType<typeof useSiteSettings>}>()
</script>

<template>
  <div class="grid gap-3">
    <div v-for="row in rows" :key="row.key">
      <Field orientation="horizontal">
        <FieldLabel class="flex-1" :for="row.key">{{ row.label }}</FieldLabel>
        <Switch :id="row.key" :model-value="row.setting.value" :disabled="!row.setting.ready || row.setting.saving" @update:model-value="row.setting.set"/>
      </Field>
      <div v-if="row.setting.error" role="alert">
        {{ row.setting.error }}
        <Button size="sm" variant="ghost" @click="row.setting.ready ? row.setting.set(row.setting.value) : row.setting.get()">Retry</Button>
      </div>
    </div>
  </div>
</template>
