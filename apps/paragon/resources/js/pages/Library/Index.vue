<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { Plus } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Sidebar, SidebarContent, SidebarHeader } from 'workspace-packages/ui/sidebar';
</script>

<template>
    <div class="flex min-h-0 flex-1">
        <Head title="Library" />

        <!-- Library sidebar -->
        <Sidebar collapsible="none" size="default" class="">
            <SidebarHeader class="flex-row items-center justify-between pl-4">
                <h1 class="font-semibold tracking-wide">Library</h1>

                <!-- Library header action -->
                <Button type="button" variant="ghost" size="icon">
                    <Plus />
                </Button>
            </SidebarHeader>

            <!-- Library content -->
            <SidebarContent>
                <div />
            </SidebarContent>
        </Sidebar>
    </div>
</template>
