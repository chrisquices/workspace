<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { ref } from 'vue';
import { Plus } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Sidebar, SidebarContent, SidebarHeader } from 'workspace-packages/ui/sidebar';
import LibraryBrowser from '@/components/Library/LibraryBrowser.vue';
import { PreviewProvider } from '@/components/Preview';
import type { LibraryItem } from '@/types/library';

const props = defineProps<{libraryItems: LibraryItem[]}>();

// region --- Library Browser --------------------------------------------------------------------------------------------------------------
const browser = ref<InstanceType<typeof LibraryBrowser> | null>(null);

// endregion
</script>

<template>
    <div class="flex min-h-0 flex-1">
        <Head title="Library" />

        <!-- Library sidebar -->
        <Sidebar collapsible="none" size="default" class="">
            <SidebarHeader class="flex-row items-center justify-between pl-4">
                <h1 class="font-semibold tracking-wide">Library</h1>

                <!-- Library header action -->
                <Button type="button" variant="ghost" size="icon" @click="browser?.openFilePicker()">
                    <Plus />
                </Button>
            </SidebarHeader>

            <!-- Library content -->
            <SidebarContent>
                <div />
            </SidebarContent>
        </Sidebar>

        <PreviewProvider>
            <LibraryBrowser ref="browser" :library-items="props.libraryItems" />
        </PreviewProvider>
    </div>
</template>
