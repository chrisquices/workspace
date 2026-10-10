<script setup lang="ts">
import { computed, ref } from "vue";
import { Avatar, AvatarImage } from "workspace-packages/ui/avatar";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { Input } from "workspace-packages/ui/input";

type PickerItem = {
  id: string | number;
  name: string;
  thumbnailUrl?: string;
  metadata?: { enabled?: boolean | null };
};

const props = defineProps<{
  label: string;
  title: string;
  items: PickerItem[];
  selected?: PickerItem;
}>();
const emit = defineEmits<{ select: [id: string | number] }>();
const open = ref(false);
const search = ref("");
const filteredItems = computed(function () {
  const query = search.value.trim().toLowerCase();

  return props.items.filter(function (item) {
    return item.name.toLowerCase().includes(query);
  });
});

function select(item: PickerItem): void {
  emit("select", item.id);
  open.value = false;
}

function resetSearch(): void {
  search.value = "";
}
</script>

<template>
  <div class="min-w-0">
      <Button type="button" variant="secondary" class="h-full w-full min-w-0 flex-col items-center justify-start gap-2 px-2 py-3 text-center" aria-haspopup="dialog" :aria-expanded="open" :title="selected?.name" @click="open = true">
        <Avatar v-if="selected?.thumbnailUrl" class="aspect-square h-auto w-full rounded-md">
          <AvatarImage :src="selected.thumbnailUrl" alt="" />
        </Avatar>
        <span class="flex w-full min-w-0 flex-col items-center gap-1">
          <span class="text-xs text-foreground-muted">{{ label }}</span>
          <span class="w-full truncate text-xs">{{ selected?.name ?? 'Select' }}</span>
        </span>
      </Button>
    <Dialog v-model:open="open" @update:open="resetSearch">
    <DialogContent class="sm:max-w-2xl" :aria-describedby="undefined">
      <DialogHeader>
        <DialogTitle>{{ title }}</DialogTitle>
      </DialogHeader>
      <Input v-model="search" type="search" :aria-label="`Search ${title.toLowerCase()}`" :placeholder="`Search ${title.toLowerCase()}…`" />
      <Grid class="grid-cols-2! sm:grid-cols-3!">
        <GridItem v-for="item in filteredItems" :key="item.id" interactive :selected="selected?.id === item.id" :disabled="item.metadata?.enabled === false" :aria-label="item.name" @click="select(item)">
          <GridItemContent aspect="square" mime-type="image/jpeg" :thumbnail-url="item.thumbnailUrl" :alt="item.name" />
          <GridItemLabel :name="item.name" />
        </GridItem>
      </Grid>
      <p v-if="!filteredItems.length" class="text-sm text-foreground-muted">No results.</p>
    </DialogContent>
    </Dialog>
  </div>
</template>
