<script setup lang="ts">
import {ref} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from 'workspace-packages/ui/card';

const folders = ref<string[]>([]);

function addFolder(): void {
    folders.value.push(`Folder ${folders.value.length + 1}`);
}

function clearFolders(): void {
    folders.value = [];
}
</script>

<template>
    <div class="pointer-events-auto min-h-[160dvh] bg-background px-6 pt-[55dvh] pb-32 text-foreground">
        <div class="mx-auto grid max-w-xl gap-8">

            <!-- Demo workspace -->
            <Card>
                <CardHeader>
                    <CardTitle>Demo workspace</CardTitle>
                </CardHeader>

                <CardContent class="gap-4">
                    <p class="text-sm text-foreground-muted">Try the buttons and scroll this page while Lumi floats above it. These folders stay in this preview only.</p>
                    <div class="grid grid-cols-3 gap-1">

                        <!-- Add folder -->
                        <Button type="button" size="sm" variant="primary" @click="addFolder">
                            Add folder
                        </Button>

                        <!-- Clear folders -->
                        <Button type="button" size="sm" variant="secondary" :disabled="!folders.length" @click="clearFolders">
                            Clear folders
                        </Button>
                    </div>
                    <p role="status" class="text-sm text-foreground-muted">{{ folders.length }} folders</p>
                    <ul v-if="folders.length" class="grid gap-2 text-sm">
                        <li v-for="folder in folders" :key="folder" class="rounded-md border border-border p-3">{{ folder }}</li>
                    </ul>
                </CardContent>
            </Card>
            <p class="pt-40 text-center text-sm text-foreground-muted">The workspace scrolls. Lumi’s ground stays at the bottom of the viewport.</p>
        </div>
    </div>
</template>
