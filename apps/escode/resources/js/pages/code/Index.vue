<script setup lang="ts">
import { FileCheck } from '@lucide/vue';
import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup,
} from 'workspace-packages/ui/resizable';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from 'workspace-packages/ui/sidebar';
import { computed, onActivated, onDeactivated, onMounted, ref } from 'vue';
import Agent from '@/pages/code/partials/Agent.vue';
import type { ConversationTurn } from '@/pages/code/partials/Agent.vue';
import type { OpenCodeProject, PreferredModel } from '@/types/opencode';
import Review from '@/pages/code/partials/Review.vue';

defineProps<{
    projects: OpenCodeProject[];
    preferredModels: PreferredModel[];
    conversation: { data: { turns: ConversationTurn[] } } | null;
    activeProjectId: string | null;
    activeConversationId: string | null;
}>();

const pageActive = ref(false);
const resizing = ref(false);
const hasOpenWidgets = ref(true);
const panelClasses = computed(() => [
    'min-w-0',
    !resizing.value &&
        'transition-[flex-grow] duration-300 ease-in-out motion-reduce:transition-none',
]);

function onLayout(layout: number[]): void {
    hasOpenWidgets.value = layout.slice(1).some((size) => size > 0);
}

// Cached pages should only contribute sidebar buttons while active.
onMounted(() => (pageActive.value = true));
onActivated(() => (pageActive.value = true));
onDeactivated(() => (pageActive.value = false));
</script>

<template>

    <!-- Agent and review panes -->
    <ResizablePanelGroup
        direction="horizontal"
        :class="['transition-[gap] duration-300 ease-in-out motion-reduce:transition-none', hasOpenWidgets || resizing ? 'gap-1' : 'gap-0']"
        @layout="onLayout">

        <!-- Agent -->
        <ResizablePanel :default-size="25" :min-size="25" :class="[panelClasses]">
            <Agent
                :projects="projects"
                :preferred-models="preferredModels"
                :conversation="conversation"
                :active-project-id="activeProjectId"
                :active-conversation-id="activeConversationId" />
        </ResizablePanel>

        <!-- Handle -->
        <ResizableHandle v-show="hasOpenWidgets || resizing" :disabled="!hasOpenWidgets && !resizing" @dragging="resizing = $event" />

        <!-- Review -->
        <ResizablePanel
            v-slot="{ collapse, expand, isCollapsed }"
            collapsible
            :collapsed-size="0"
            :default-size="75"
            :min-size="25"
            :class="[panelClasses]">
            <Teleport v-if="pageActive" defer to="#page-widgets">
                <SidebarMenu class="contents">
                    <SidebarMenuItem>

                        <!-- Review -->
                        <SidebarMenuButton
                            type="button"
                            size="icon"
                            :is-active="!isCollapsed"
                            tooltip="Review"
                            @click="isCollapsed ? expand() : collapse()">
                            <FileCheck />
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </Teleport>

            <Transition
                enter-active-class="transition-opacity duration-300 ease-in-out motion-reduce:transition-none"
                leave-active-class="transition-opacity duration-300 ease-in-out motion-reduce:transition-none"
                enter-from-class="opacity-0"
                leave-to-class="opacity-0">
                <Review
                    v-show="!isCollapsed"
                    :key="activeConversationId ?? 'new'"
                    :conversation-id="activeConversationId"
                    :inert="isCollapsed" />
            </Transition>
        </ResizablePanel>
    </ResizablePanelGroup>
</template>
