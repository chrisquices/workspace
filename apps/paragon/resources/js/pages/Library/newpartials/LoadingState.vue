<script setup lang="ts">
import { DotLoader } from "workspace-packages/ui/dot-loader";

const props = defineProps<{
    loading: boolean;
    label: string;
}>();
</script>

<template>
    <div class="relative flex flex-1 flex-col">
        <!-- Library loading -->
        <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                    leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
            <div v-if="props.loading" class="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                <!-- Dot loader -->
                <DotLoader view-box="0 0 780 780" preserveAspectRatio="xMidYMid slice" :label="props.label" start-at-edge />
            </div>
        </Transition>

        <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                    leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
            <div v-show="!props.loading" class="flex min-w-0 flex-1 flex-col" :inert="props.loading">
                <slot />
            </div>
        </Transition>
    </div>
</template>
