<script setup lang="ts">
import { Download, Image } from "@lucide/vue";
import { ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger } from "workspace-packages/ui/context-menu";
import { mediaIcons } from "@/lib/media";
import type { DownloadFormat, SpaceItem } from "@/types/space";

const props = defineProps<{ item: SpaceItem }>();
const emit = defineEmits<{ trigger: [format: DownloadFormat] }>();
</script>

<template>
    <ContextMenuSub>
        <ContextMenuSubTrigger title="Download options" aria-label="Download options">
            <Download aria-hidden="true" />
            <span>Download</span>
        </ContextMenuSubTrigger>

        <ContextMenuSubContent class="max-w-64">
            <ContextMenuItem @select="emit('trigger', 'original')">
                <component :is="mediaIcons[props.item.type]" aria-hidden="true" />
                <span>Source · {{ props.item.extension }}</span>
                <span class="ml-auto text-xs text-foreground-muted">{{ props.item.sizeFormatted }}</span>
            </ContextMenuItem>

            <ContextMenuSeparator />
            <ContextMenuItem
                v-for="resolution in props.item.resolutions"
                :key="`${resolution.value}-source`"
                @select="emit('trigger', `${resolution.value}-source`)">
                <Image aria-hidden="true" />
                <span>{{ resolution.value }} · {{ resolution.width }} × {{ resolution.height }} · {{ props.item.extension }}</span>
            </ContextMenuItem>

            <template v-if="!['jpg', 'jpeg'].includes(props.item.extension.toLowerCase())">
                <ContextMenuSeparator />
                <ContextMenuLabel>JPG variants</ContextMenuLabel>
                <ContextMenuItem
                    v-for="resolution in props.item.resolutions"
                    :key="`${resolution.value}-jpg`"
                    @select="emit('trigger', `${resolution.value}-jpg`)">
                    <Image aria-hidden="true" />
                    <span>{{ resolution.value }} · {{ resolution.width }} × {{ resolution.height }} · JPG</span>
                </ContextMenuItem>
            </template>
        </ContextMenuSubContent>
    </ContextMenuSub>
</template>
