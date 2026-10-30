<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { computed, onMounted, ref, watch } from 'vue';
import { Download, Folder, FolderPlus, Library, Play, Search, Share2, Star, Trash2, Undo2, Pencil, Film } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Grid, GridItem, GridItemContent, GridItemLabel } from 'workspace-packages/ui/grid';
import { Input } from 'workspace-packages/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from 'workspace-packages/ui/input-group';
import { Label } from 'workspace-packages/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'workspace-packages/ui/select';
import { Sidebar, SidebarContent } from 'workspace-packages/ui/sidebar';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from 'workspace-packages/ui/resizable';
import { VideoPlayer } from 'workspace-packages/ui/video-player';
import { library } from '@/routes';

type Recording = {
    id: string;
    title: string;
    environment: string;
    recordedAt: string;
    folder: string;
    favorite: boolean;
    trashed: boolean;
};
type LibraryState = { recordings: Recording[]; folders: string[] };

const demoSource = 'https://developer.mozilla.org/shared-assets/videos/flower.mp4';
const recordings = ref<Recording[]>([
    { id: 'python-basics', title: 'Python fundamentals', environment: 'Python', recordedAt: '2026-10-11T15:00:00Z', folder: 'Workshops', favorite: true, trashed: false },
    { id: 'vue-components', title: 'Building Vue components', environment: 'Vue', recordedAt: '2026-10-10T14:00:00Z', folder: 'Workshops', favorite: false, trashed: false },
    { id: 'react-review', title: 'React code review', environment: 'React', recordedAt: '2026-10-09T16:00:00Z', folder: 'Code reviews', favorite: true, trashed: false },
    { id: 'typescript-pair', title: 'Pairing with TypeScript', environment: 'TypeScript', recordedAt: '2026-10-08T12:00:00Z', folder: '', favorite: false, trashed: false },
    { id: 'php-debug', title: 'Debugging a PHP application', environment: 'PHP', recordedAt: '2026-10-07T17:00:00Z', folder: 'Code reviews', favorite: false, trashed: false },
    { id: 'javascript-interview', title: 'JavaScript interview practice', environment: 'JavaScript', recordedAt: '2026-10-06T13:00:00Z', folder: '', favorite: false, trashed: false },
]);
const folders = ref(['Workshops', 'Code reviews']);
const collection = ref('all');
const search = ref('');
const environmentFilter = ref('all');
const sortOrder = ref('newest');
const selectedId = ref('');
const replayId = ref('');
const replayVersion = ref(0);
const newFolder = ref('');
const creatingFolder = ref(false);
const editingTitle = ref(false);
const draftTitle = ref('');
const message = ref('');
const storageReady = ref(false);
const environmentOptions = computed(function () {
    return [
        ...new Set(
            recordings.value.map(function (recording) {
                return recording.environment;
            }),
        ),
    ].sort();
});
const selectedRecording = computed(function () {
    return recordings.value.find(function (recording) {
        return recording.id === selectedId.value;
    });
});
const replayRecording = computed(function () {
    return recordings.value.find(function (recording) {
        return recording.id === replayId.value && !recording.trashed;
    });
});
const collectionTitle = computed(function () {
    if (collection.value === 'all') {
        return 'All recordings';
    }
    if (collection.value === 'favorites') {
        return 'Favorites';
    }
    if (collection.value === 'trash') {
        return 'Trash';
    }

    return collection.value.slice(7);
});
const filteredRecordings = computed(function () {
    const query = search.value.trim().toLowerCase();

    return recordings.value
        .filter(function (recording) {
            if (recording.trashed !== (collection.value === 'trash')) {
                return false;
            }
            if (collection.value === 'favorites' && !recording.favorite) {
                return false;
            }
            if (collection.value.startsWith('folder:') && recording.folder !== collection.value.slice(7)) {
                return false;
            }
            if (environmentFilter.value !== 'all' && recording.environment !== environmentFilter.value) {
                return false;
            }

            return `${recording.title} ${recording.environment} ${recording.folder}`.toLowerCase().includes(query);
        })
        .sort(function (left, right) {
            if (sortOrder.value === 'name') {
                return left.title.localeCompare(right.title);
            }

            const difference = Date.parse(right.recordedAt) - Date.parse(left.recordedAt);

            return sortOrder.value === 'oldest' ? -difference : difference;
        });
});

function selectCollection(value: string): void {
    collection.value = value;
}

function toggleFolderForm(): void {
    creatingFolder.value = !creatingFolder.value;
}

function selectRecording(recording: Recording): void {
    selectedId.value = recording.id;
    editingTitle.value = false;
    message.value = '';
}

function replay(): void {
    if (selectedRecording.value && !selectedRecording.value.trashed) {
        replayId.value = selectedRecording.value.id;
        replayVersion.value += 1;
    }
}

function toggleFavorite(): void {
    if (selectedRecording.value) {
        selectedRecording.value.favorite = !selectedRecording.value.favorite;
    }
}

function trashRecording(): void {
    if (!selectedRecording.value) {
        return;
    }

    selectedRecording.value.trashed = true;

    if (replayId.value === selectedId.value) {
        replayId.value = '';
    }

    selectedId.value = '';
    message.value = 'Moved to Trash. You can restore it there.';
}

function restoreRecording(): void {
    if (selectedRecording.value) {
        selectedRecording.value.trashed = false;
        selectedId.value = '';
        message.value = 'Recording restored.';
    }
}

function beginRename(): void {
    draftTitle.value = selectedRecording.value?.title ?? '';
    editingTitle.value = true;
}

function renameRecording(): void {
    if (selectedRecording.value && draftTitle.value.trim()) {
        selectedRecording.value.title = draftTitle.value.trim();
        editingTitle.value = false;
    }
}

function createFolder(): void {
    const name = newFolder.value.trim();

    if (!name) {
        return;
    }
    if (
        folders.value.some(function (folder) {
            return folder.toLowerCase() === name.toLowerCase();
        })
    ) {
        message.value = 'A folder with that name already exists.';

        return;
    }

    folders.value.push(name);
    newFolder.value = '';
    creatingFolder.value = false;
    collection.value = `folder:${name}`;
}

function moveRecording(value: unknown): void {
    if (selectedRecording.value && typeof value === 'string') {
        selectedRecording.value.folder = value === 'unfiled' ? '' : value.slice(7);
    }
}

async function shareRecording(): Promise<void> {
    if (!selectedRecording.value) {
        return;
    }

    const url = new URL(library().url, window.location.origin);
    url.searchParams.set('recording', selectedRecording.value.id);

    try {
        await navigator.clipboard.writeText(url.href);
        message.value = 'Replay link copied. Sample links work with the demo library.';
    } catch {
        message.value = 'Could not copy the link. Select and copy it below.';
        shareLink.value = url.href;
    }
}
const shareLink = ref('');

async function downloadRecording(): Promise<void> {
    if (!selectedRecording.value) {
        return;
    }

    const title = selectedRecording.value.title;

    try {
        const response = await fetch(demoSource);

        if (!response.ok) {
            throw new Error('Download failed');
        }

        const url = URL.createObjectURL(await response.blob());
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${title.replace(/[^a-z0-9 -]/gi, '') || 'recording'}.mp4`;
        anchor.click();
        setTimeout(function () {
            URL.revokeObjectURL(url);
        }, 1000);
        message.value = 'Demo clip downloaded.';
    } catch {
        message.value = 'The demo clip could not be downloaded. Please try again.';
    }
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'America/Asuncion' }).format(new Date(value));
}

function folderCount(folder: string): number {
    return recordings.value.filter(function (recording) {
        return !recording.trashed && recording.folder === folder;
    }).length;
}

onMounted(function () {
    try {
        const saved = localStorage.getItem('pragma-library-demo');

        if (saved) {
            const state: LibraryState = JSON.parse(saved);

            if (Array.isArray(state.recordings) && Array.isArray(state.folders)) {
                recordings.value = state.recordings;
                folders.value = state.folders;
            }
        }
    } catch {
        message.value = 'Demo changes could not be restored.';
    }

    storageReady.value = true;
    const requested = new URLSearchParams(window.location.search).get('recording');
    const recording = recordings.value.find(function (item) {
        return item.id === requested && !item.trashed;
    });

    if (recording) {
        selectRecording(recording);
        replay();
    }
});

watch(
    [recordings, folders],
    function () {
        if (!storageReady.value) {
            return;
        }

        try {
            localStorage.setItem('pragma-library-demo', JSON.stringify({ recordings: recordings.value, folders: folders.value }));
        } catch {
            message.value = 'Changes will last for this visit only.';
        }
    },
    { deep: true },
);
</script>

<template>
    <Head>
        <title>Library</title>
    </Head>
    <div class="flex h-full min-h-0 w-full">

        <!-- Library folders -->
        <Sidebar collapsible="none" class="hidden shrink-0 bg-transparent md:flex">

            <!-- Library navigation -->
            <SidebarContent class="gap-6 p-4">
                <h1 class="flex items-center gap-2 text-lg font-semibold"><Library class="size-5" /> Library</h1>

                <div class="space-y-1">

                    <!-- All recordings -->
                    <Button type="button" :variant="collection === 'all' ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" @click="selectCollection('all')">
                        <Film /> All recordings
                    </Button>

                    <!-- Favorites -->
                    <Button type="button" :variant="collection === 'favorites' ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" @click="selectCollection('favorites')">
                        <Star /> Favorites
                    </Button>

                    <!-- Trash -->
                    <Button type="button" :variant="collection === 'trash' ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" @click="selectCollection('trash')">
                        <Trash2 /> Trash
                    </Button>
                </div>

                <div class="space-y-2">
                    <div class="flex items-center justify-between">
                        <h2 class="text-xs font-semibold text-foreground-muted">Folders</h2>

                        <!-- New folder -->
                        <Button type="button" variant="ghost" size="icon-xs" @click="toggleFolderForm">
                            <FolderPlus /><span class="sr-only">New folder</span>
                        </Button>
                    </div>
                    <template v-for="folder in folders" :key="folder">

                        <!-- Folder -->
                        <Button type="button" :variant="collection === `folder:${folder}` ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" @click="selectCollection(`folder:${folder}`)">
                            <Folder /><span class="truncate">
                                {{ folder }}
                            </span><span class="ml-auto text-xs text-foreground-muted">{{ folderCount(folder) }}</span>
                        </Button>
                    </template>
                </div>
            </SidebarContent>
        </Sidebar>

        <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2 md:pl-0">
            <header class="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface p-4">
                <div>
                    <h2 class="font-semibold">{{ collectionTitle }}</h2>
                    <p class="mt-1 text-xs text-foreground-muted">Demo library · sample sessions with a demo video clip</p>
                </div>

                <!-- New folder -->
                <Button type="button" variant="outline" size="sm" @click="toggleFolderForm">
                    <FolderPlus /> New folder
                </Button>
            </header>
            <form v-if="creatingFolder" class="flex items-center gap-2 rounded-md bg-surface p-3" @submit.prevent="createFolder">

                <!-- Folder name -->
                <Input
                    id="library-folder-name"
                    type="text"
                    v-model="newFolder"
                    placeholder="Folder name"
                    class="max-w-64" />

                <!-- Create folder -->
                <Button type="submit" variant="primary" size="default">
                    Create folder
                </Button>
            </form>
            <div class="flex flex-wrap items-center gap-2 rounded-md bg-surface p-3">
                <InputGroup class="min-w-40 flex-1">
                    <InputGroupAddon><Search class="size-4" /></InputGroupAddon>

                    <InputGroupInput v-model="search" placeholder="Search recordings" />
                </InputGroup>

                <!-- All recordings -->
                <Select v-model="collection">
                    <SelectTrigger class="w-40 md:hidden"><SelectValue placeholder="Collection" /></SelectTrigger>

                    <SelectContent>
                        <SelectItem value="all">All recordings</SelectItem>

                        <SelectItem value="favorites">Favorites</SelectItem>

                        <SelectItem value="trash">Trash</SelectItem>

                        <SelectItem v-for="folder in folders" :key="folder" :value="`folder:${folder}`">{{ folder }}</SelectItem>
                    </SelectContent>
                </Select>

                <!-- All environments -->
                <Select v-model="environmentFilter">
                    <SelectTrigger class="w-40"><SelectValue placeholder="Environment" /></SelectTrigger>

                    <SelectContent>
                        <SelectItem value="all">All environments</SelectItem>

                        <SelectItem v-for="environment in environmentOptions" :key="environment" :value="environment">{{ environment }}</SelectItem>
                    </SelectContent>
                </Select>

                <!-- Newest first -->
                <Select v-model="sortOrder">
                    <SelectTrigger class="w-36"><SelectValue /></SelectTrigger>

                    <SelectContent>
                        <SelectItem value="newest">Newest first</SelectItem>

                        <SelectItem value="oldest">Oldest first</SelectItem>

                        <SelectItem value="name">Name A–Z</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <p v-if="message" class="px-3 text-sm text-foreground-muted">{{ message }}</p>

            <!-- Replay link -->
            <Input
                id="library-share-link"
                type="text"
                v-if="shareLink"
                :model-value="shareLink"
                readonly />

            <!-- Recording browser and replay -->
            <ResizablePanelGroup direction="horizontal" class="min-h-0 flex-1">

                <!-- Recordings -->
                <ResizablePanel :default-size="55" :min-size="25" class="min-w-0 overflow-y-auto rounded-md bg-surface p-4">
                    <p class="mb-4 text-xs text-foreground-muted">{{ filteredRecordings.length }} recordings</p>

                    <!-- Recordings -->
                    <Grid item-size="13rem" gap="md">
                        <GridItem v-for="recording in filteredRecordings" :key="recording.id" interactive :selected="selectedId === recording.id" @click="selectRecording(recording)">

                            <!-- Recording preview -->
                            <GridItemContent aspect="wide" mime-type="video/mp4" class="flex items-center justify-center">
                                <Play class="size-8 text-foreground-muted"/>
                            </GridItemContent>

                            <!-- Recording details -->
                            <GridItemLabel variant="below" :name="recording.title" class="space-y-2"><div class="flex items-center gap-2"><span class="truncate">{{ recording.title }}</span><Star v-if="recording.favorite" class="ml-auto size-3 fill-current text-warning"/></div><p class="font-normal text-foreground-muted">{{ recording.environment }} · {{ formatDate(recording.recordedAt) }}</p><p class="font-normal text-foreground-muted">{{ recording.folder || 'Unfiled' }}</p></GridItemLabel>
                        </GridItem>
                    </Grid>
                    <div v-if="!filteredRecordings.length" class="flex min-h-48 flex-col items-center justify-center gap-3 text-center text-foreground-muted">
                        <Film class="size-8" />
                        <p>No recordings here</p>
                        <p class="text-xs">Try another folder or change your filters.</p>
                    </div>
                </ResizablePanel>

                <!-- Handle -->
                <ResizableHandle class="mx-1 bg-transparent" />
                <ResizablePanel :default-size="45" :min-size="30" class="min-w-0 overflow-y-auto rounded-md bg-surface p-4">
                    <div v-if="selectedRecording" class="space-y-5">
                        <form v-if="editingTitle" class="flex items-center gap-2" @submit.prevent="renameRecording">

                            <!-- Recording name -->
                            <Input
                                id="library-recording-name"
                                type="text"
                                v-model="draftTitle" />

                            <!-- Save -->
                            <Button type="submit" variant="primary" size="sm">
                                Save
                            </Button>
                        </form>
                        <div v-else>
                            <h2 class="text-lg font-semibold break-words">{{ selectedRecording.title }}</h2>
                            <p class="mt-1 text-xs text-foreground-muted">{{ selectedRecording.environment }} · {{ formatDate(selectedRecording.recordedAt) }}</p>
                        </div>

                        <!-- Session replay -->
                        <VideoPlayer
                            v-if="replayRecording && replayRecording.id === selectedRecording.id"
                            :key="`${replayRecording.id}-${replayVersion}`"
                            :player-id="`library-${replayRecording.id}`"
                            :sources="[{ src: demoSource, type: 'video/mp4' }]"
                            :config="{ autoplay: true }"
                            class="w-full" />
                        <div v-else class="flex aspect-video items-center justify-center rounded-md bg-black/30"><Film class="size-12 text-foreground-muted" /></div>
                        <div v-if="!selectedRecording.trashed" class="flex flex-wrap gap-2">

                            <!-- Replay -->
                            <Button type="button" variant="primary" size="sm" @click="replay">
                                <Play /> Replay
                            </Button>

                            <!-- Download -->
                            <Button type="button" variant="outline" size="sm" @click="downloadRecording">
                                <Download /> Download
                            </Button>

                            <!-- Share -->
                            <Button type="button" variant="outline" size="sm" @click="shareRecording">
                                <Share2 /> Share
                            </Button>
                        </div>
                        <div class="flex flex-wrap gap-2">

                            <!-- Favorite -->
                            <Button v-if="!selectedRecording.trashed" type="button" variant="ghost" size="sm" @click="toggleFavorite">
                                <Star :class="[selectedRecording.favorite && 'fill-current text-warning']" /> {{ selectedRecording.favorite ? 'Unfavorite' : 'Favorite' }}
                            </Button>

                            <!-- Rename -->
                            <Button v-if="!selectedRecording.trashed" type="button" variant="ghost" size="sm" @click="beginRename">
                                <Pencil /> Rename
                            </Button>

                            <!-- Delete -->
                            <Button v-if="!selectedRecording.trashed" type="button" variant="ghost" size="sm" @click="trashRecording">
                                <Trash2 /> Delete
                            </Button>

                            <!-- Restore -->
                            <Button v-else type="button" variant="primary" size="sm" @click="restoreRecording">
                                <Undo2 /> Restore recording
                            </Button>
                        </div>
                        <div v-if="!selectedRecording.trashed" class="space-y-2">
                            <Label for="library-move-folder">Move to folder</Label>

                            <!-- Unfiled -->
                            <Select :model-value="selectedRecording.folder ? `folder:${selectedRecording.folder}` : 'unfiled'" @update:model-value="moveRecording">
                                <SelectTrigger id="library-move-folder" class="w-full"><SelectValue /></SelectTrigger>

                                <SelectContent>
                                    <SelectItem value="unfiled">Unfiled</SelectItem>

                                    <SelectItem v-for="folder in folders" :key="folder" :value="`folder:${folder}`">{{ folder }}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div v-else class="flex h-full min-h-48 flex-col items-center justify-center gap-3 text-center text-foreground-muted">
                        <Play class="size-10" />
                        <h2 class="font-semibold">Select a recording</h2>
                        <p class="max-w-56 text-sm">Replay a session or manage it from here.</p>
                    </div>
                </ResizablePanel>
            </ResizablePanelGroup>
        </div>
    </div>
</template>
