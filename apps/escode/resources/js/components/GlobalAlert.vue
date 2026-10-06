<script setup lang="ts">
import { CircleCheck, CircleAlert, TriangleAlert, Info, X } from "@lucide/vue";
import { Alert, AlertTitle, AlertDescription } from "workspace-packages/ui/alert";
import { Button } from "workspace-packages/ui/button";
import { currentGlobalAlert } from "@/services/globalAlert";

const appearance = {
  success: { variant: "success", icon: CircleCheck },
  error: { variant: "destructive", icon: CircleAlert },
  warning: { variant: "warning", icon: TriangleAlert },
  info: { variant: "info", icon: Info },
} as const;
</script>

<template>
  <div v-if="currentGlobalAlert" class="relative">

    <!-- Global alert -->
    <Alert :variant="appearance[currentGlobalAlert.type].variant" class="rounded-none border-0 text-center h-topbar-height-xs flex items-center justify-center p-0">
      <AlertTitle>{{ currentGlobalAlert.title }}</AlertTitle>
    </Alert>  </div>
</template>
