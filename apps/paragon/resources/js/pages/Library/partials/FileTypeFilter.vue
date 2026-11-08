<script setup lang="ts">
import {ChevronDown, Filter, Minus} from '@lucide/vue';
import {computed} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuTrigger} from 'workspace-packages/ui/dropdown-menu';

// region --- File Type Filter -------------------------------------------------------------------------------------------------------------

const props = defineProps<{formats: Record<string, string[]>}>();
const selected = defineModel<string[] | null>({required: true});

const labels: Record<string, string> = {image: 'Images', video: 'Videos', audio: 'Audio', document: 'Documents'};
const groups = computed(function () {
  return Object.entries(props.formats).map(function ([type, extensions]) {
    return {
      type: type,
      label: labels[type] ?? type.charAt(0).toUpperCase() + type.slice(1),
      formats: extensions.map(function (extension) {
        return ({key: `extension:${extension.toLowerCase()}`, label: extension.toUpperCase()});
      }),
    };
  });
});
const checkedKeys = computed(function () {
  return new Set(selected.value ?? []);
});

function groupState(keys: string[]): boolean | 'indeterminate' {
  const count = keys.filter(function (key) {
    return checkedKeys.value.has(key);
  }).length;
  if (count === 0) return false;

  return count === keys.length ? true : 'indeterminate';
}

function setChecked(keys: string[], checked: boolean): void {
  const next = new Set(checkedKeys.value);

  for (const key of keys) {
    if (checked) next.add(key);
    else next.delete(key);
  }

  selected.value = next.size ? [...next] : null;
}

function setAll(): void {
  selected.value = null;
}

// endregion
</script>

<template>

  <!-- File type filter -->
  <DropdownMenu>
    <DropdownMenuTrigger as-child>

      <!-- File types -->
      <Button type="button" variant="secondary" size="xs">
        <Filter/>
        {{ selected === null ? 'All file types' : 'File types' }}
        <ChevronDown/>
      </Button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="start" class="max-h-80 w-48 overflow-y-auto">

      <!-- All file types -->
      <DropdownMenuCheckboxItem :model-value="selected === null ? true : 'indeterminate'" @select.prevent @update:model-value="setAll">
        <template v-if="selected?.length" #indicator-icon><Minus/></template>
        All file types
      </DropdownMenuCheckboxItem>

      <!-- Folders -->
        <DropdownMenuCheckboxItem :model-value="checkedKeys.has('folder')" @select.prevent @update:model-value="setChecked(['folder'], $event)">Folders</DropdownMenuCheckboxItem>

      <!-- Format groups -->
      <DropdownMenuGroup v-for="group in groups" :key="group.type">

        <!-- Format category -->
        <DropdownMenuCheckboxItem :model-value="groupState(group.formats.map(format => format.key))" @select.prevent @update:model-value="setChecked(group.formats.map(format => format.key), $event)">
          <template v-if="groupState(group.formats.map(format => format.key)) === 'indeterminate'" #indicator-icon><Minus/></template>
          {{ group.label }}
        </DropdownMenuCheckboxItem>

        <!-- File format -->
          <DropdownMenuCheckboxItem v-for="format in group.formats" :key="format.key" :model-value="checkedKeys.has(format.key)" class="ml-4" @select.prevent @update:model-value="setChecked([format.key], $event)">{{ format.label }}</DropdownMenuCheckboxItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
