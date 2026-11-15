<script setup lang="ts">
import {Caption} from "workspace-packages/ui/caption";
import {Tooltip, TooltipContent, TooltipTrigger} from "workspace-packages/ui/tooltip";
import UtilityBar from "@/components/UtilityBar.vue";

const props = defineProps<{
  itemCount: number
}>();
</script>

<template>
  <UtilityBar>
    <Tooltip>
      <TooltipTrigger as-child>
        <Caption>{{ props.itemCount }} items</Caption>
      </TooltipTrigger>

      <TooltipContent>Items</TooltipContent>
    </Tooltip>
  </UtilityBar>
</template>

<style></style>
