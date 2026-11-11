<script setup lang="ts">
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider } from "workspace-packages/ui/sidebar";
import { computed, ref } from "vue";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Button } from "workspace-packages/ui/button";
import { Tree } from "workspace-packages/ui/tree";
import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown, ChevronDown, FileUp, Filter, FolderPlus, FolderUp, Grid2X2, Info, List, Minus, Plus, RotateCcw, Square, SquareCheck, Trash2, X } from "@lucide/vue";
import { ButtonGroup } from "workspace-packages/ui/button-group";

interface DemoItem {
    uid: string
    name: string
    type: string
    size: number
    created_at: number
    trashed: boolean
}

const selectedUids = ref<string[]>([]);
const isTrash = ref(false);

function setSortBy(value: unknown) {
    if (value === "name" || value === "type" || value === "size" || value === "created_at") {
        sortBy.value = value;
    }
}

function receiveFiles(event: Event) {
    const input = event.target as HTMLInputElement;

    for (const file of Array.from(input.files ?? [])) {
        allItems.value.push({
            uid: crypto.randomUUID(),
            name: file.name,
            type: file.type.startsWith("image/") ? "image" : file.type.startsWith("audio/") ? "audio" : "document",
            size: file.size,
            created_at: Date.now(),
            trashed: false,
        });
    }

    notice.value = `Added ${input.files?.length ?? 0} local files`;
    input.value = "";
}

const allItems = ref<DemoItem[]>([
    {
        uid: "image-1",
        name: "Courtyard.jpg",
        type: "image",
        size: 4200,
        created_at: 3,
        trashed: false,
    },
    {
        uid: "audio-1",
        name: "Assembly.mp3",
        type: "audio",
        size: 8800,
        created_at: 2,
        trashed: false,
    },
    {
        uid: "document-1",
        name: "Library notes.pdf",
        type: "document",
        size: 1200,
        created_at: 1,
        trashed: false,
    },
    {
        uid: "trash-1",
        name: "Old map.png",
        type: "image",
        size: 1600,
        created_at: 0,
        trashed: true,
    },
]);

function deleteSelection() {
    allItems.value = allItems.value.filter(function (item) {
        return !selectedUids.value.includes(item.uid);
    });
    notice.value = "Deleted selected demo items";

    clearSelection();
}

function openFolderPicker() {
    folderInput.value?.click();
}

const detailsSidebarOpen = ref(true);
const detailsUid = ref("image-1");

function restoreSelection() {
    for (const item of allItems.value) {
        if (selectedUids.value.includes(item.uid)) {
            item.trashed = false;
        }
    }

    notice.value = "Restored selected demo items";

    clearSelection();
}

const libraryView = ref<"grid" | "table">("grid");
const selectedFileTypes = ref<string[] | null>(null);
const folderName = ref("");

function setAllFileTypes() {
    selectedFileTypes.value = null;
}

const newFolderOpen = ref(false);
const notice = ref("Choose a menu or button. All changes stay on this page.");
const fileInput = ref<HTMLInputElement | null>(null);

function toggleDetailsSidebar() {
    detailsSidebarOpen.value = !detailsSidebarOpen.value;
}

const folderInput = ref<HTMLInputElement | null>(null);

function openFilePicker() {
    fileInput.value?.click();
}

const sortBy = ref<"name" | "type" | "size" | "created_at">("name");

function closeDetailsSidebar() {
    detailsSidebarOpen.value = false;
}

const sortDirection = ref<"asc" | "desc">("asc");

function createFolder() {
    const name = folderName.value.trim();

    if (!name) return;

    folderNodes.value[0].children.push({
        id: crypto.randomUUID(),
        label: name,
    });

    folderName.value = "";
    newFolderOpen.value = false;
    notice.value = `Created folder ${name}`;
}

const currentFolder = ref("/");

function openNewFolder() {
    newFolderOpen.value = true;
}

function closeNewFolder() {
    newFolderOpen.value = false;
}

const expandedFolderUids = ref<string[]>(["/"]);

function setFileTypeChecked(keys: string[], checked: boolean | "indeterminate") {
    const next = new Set(checkedFileTypeKeys.value);

    for (const key of keys) {
        if (checked === true) {
            next.add(key);
        } else {
            next.delete(key);
        }
    }

    selectedFileTypes.value = [...next];
}

const folderNodes = ref([
    {
        id: "/",
        label: "Library",
        children: [
            {
                id: "pictures",
                label: "Pictures",
            },
            {
                id: "documents",
                label: "Documents",
            },
        ],
    },
]);

function fileTypeGroupState(keys: string[]): boolean | "indeterminate" {
    const count = keys.filter(function (key) {
        return checkedFileTypeKeys.value.has(key);
    }).length;

    return count === keys.length
        ? true
        : count === 0
            ? false
            : "indeterminate";
}

const fileTypeGroups = [
    {
        type: "image",
        label: "Images",
        formats: [
            {
                key: "image",
                label: "Images",
            },
        ],
    },
    {
        type: "audio",
        label: "Audio",
        formats: [
            {
                key: "audio",
                label: "Audio",
            },
        ],
    },
    {
        type: "document",
        label: "Documents",
        formats: [
            {
                key: "document",
                label: "Documents",
            },
        ],
    },
];

function toggleTrash() {
    isTrash.value = !isTrash.value;

    clearSelection();
}

const checkedFileTypeKeys = computed(() => new Set(selectedFileTypes.value ?? [
    "folder",
    "image",
    "audio",
    "document",
]));

function setLibraryView(value: "grid" | "table") {
    libraryView.value = value;
}

const selectedFile = computed(() => allItems.value.find(function (item) {
    return item.uid === detailsUid.value;
}));

function moveToTrash() {
    for (const item of allItems.value) {
        if (selectedUids.value.includes(item.uid)) {
            item.trashed = true;
        }
    }

    notice.value = "Moved selected demo items to Trash";

    clearSelection();
}

const items = computed(() => allItems.value
    .filter(function (item) {
        return item.trashed === isTrash.value && (selectedFileTypes.value === null || selectedFileTypes.value.includes(item.type));
    })
    .sort(function (a, b) {
        const left = a[sortBy.value];
        const right = b[sortBy.value];

        return (typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right))) * (sortDirection.value === "asc"
            ? 1
            : -1);
    }),
);

function openFolder(node: {
    id: string
    label: string
}) {
    currentFolder.value = node.id;
    notice.value = `Opened ${node.label}`;
}

const allSelected = computed(() => items.value.length > 0 && items.value.every(function (item) {
    return selectedUids.value.includes(item.uid);
}));

function clearSelection() {
    selectedUids.value = [];
}

function setSortDirection(value: "asc" | "desc") {
    sortDirection.value = value;
}

function toggleSelection(uid: string) {
    selectedUids.value = selectedUids.value.includes(uid)
        ? selectedUids.value.filter(function (value) {
                return value !== uid;
            })
        : [...selectedUids.value, uid];
    detailsUid.value = uid;
}

function selectAll() {
    selectedUids.value = items.value.map(function (item) {
        return item.uid;
    });
}
</script>

<template>
    <SidebarProvider class="rule-sandbox min-h-0 w-full">
        <div class="flex min-h-0 w-full overflow-auto" style="padding: 3px 11px 19px 2px">

            <!-- Right Sidebar -->
            <Sidebar collapsible="none" size="default" class="shrink-0 border-r border-border">
                <SidebarHeader class="flex-row items-center justify-between gap-4" style="padding: 3px 17px 22px 5px">
                    <h1 class="font-semibold">Library</h1>

                    <!-- Thing -->
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            as-child
                            :disabled="isTrash">
                            <Button type="button" :disabled="isTrash" variant="ghost" size="default">
                                <Plus />
                                <span>Thing</span>
                            </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end">

                            <!-- New Folder -->
                            <DropdownMenuItem
                                @select="openNewFolder()">
                                <FolderPlus />
                                <span>New Folder</span>
                            </DropdownMenuItem>

                            <!-- Upload File -->
                            <DropdownMenuItem @select="openFilePicker()">
                                <FileUp />
                                <span>Upload File</span>
                            </DropdownMenuItem>

                            <!-- Upload Folder -->
                            <DropdownMenuItem @select="openFolderPicker()">
                                <FolderUp />
                                <span>Upload Folder</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </SidebarHeader>

                <SidebarContent data-library-folder-tree>
                    <Tree v-model:expanded-ids="expandedFolderUids" v-model:selected-node-id="currentFolder" :nodes="folderNodes" @activate="openFolder" />
                </SidebarContent>

                <SidebarFooter style="padding: 21px 2px 4px 15px">

                    <!-- Toggle trash view -->
                    <Button aria-label="Toggle trash view" title="Toggle trash view" type="button" :variant="isTrash ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" @click.exact="toggleTrash">
                        <Trash2 />
                        <span class="sr-only">Toggle trash view</span>
                        <span>{{ isTrash ? 'Back to Library' : 'Trash' }}</span>
                    </Button>
                </SidebarFooter>
            </Sidebar>

            <main class="min-w-0 flex-1" style="padding: 27px 4px 9px 23px">
                <h2>{{ isTrash ? 'Trash' : 'Library' }} / rule sandbox</h2>
                <div class="demo-controls flex flex-wrap items-center gap-3">

                    <!-- Toggle details sidebar -->
                    <Button type="button" variant="secondary" size="default" title="" @click.exact="toggleDetailsSidebar()">
                        <Info />
                        <span>Toggle details sidebar</span>
                    </Button>

                    <!-- Trigger -->
                    <DropdownMenu>
                        <DropdownMenuTrigger as-child>
                            <Button aria-label="Trigger" title="Trigger" type="button" variant="secondary" size="xs">
                                <Filter />
                                <span class="sr-only">Trigger</span>
                                <span>{{ selectedFileTypes === null ? 'All file types' : 'File types' }}</span>
                                <ChevronDown />
                            </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="start" class="max-h-80 w-48 overflow-y-auto">
                            <DropdownMenuCheckboxItem
                                :model-value="selectedFileTypes === null ? true : 'indeterminate'"
                                @select.prevent
                                @update:model-value="setAllFileTypes">
                                <template v-if="selectedFileTypes?.length" #indicator-icon>
                                    <Minus />
                                </template>
                                All file types
                            </DropdownMenuCheckboxItem>

                            <!-- Folders -->
                            <DropdownMenuCheckboxItem
                                :model-value="checkedFileTypeKeys.has('folder')"
                                @select.prevent
                                @update:model-value="setFileTypeChecked(['folder'], $event)">
                                Folders
                            </DropdownMenuCheckboxItem>

                            <DropdownMenuGroup v-for="group in fileTypeGroups" :key="group.type">
                                <DropdownMenuCheckboxItem
                                    :model-value="fileTypeGroupState(group.formats.map(format => format.key))"
                                    @select.prevent
                                    @update:model-value="setFileTypeChecked(group.formats.map(format => format.key), $event)">
                                    <template v-if="fileTypeGroupState(group.formats.map(format => format.key)) === 'indeterminate'" #indicator-icon>
                                        <Minus />
                                    </template>
                                    {{ group.label }}
                                </DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem
                                    v-for="format in group.formats"
                                    :key="format.key"
                                    :model-value="checkedFileTypeKeys.has(format.key)"
                                    class="ml-4"
                                    @select.prevent
                                    @update:model-value="setFileTypeChecked([format.key], $event)">
                                    {{ format.label }}
                                </DropdownMenuCheckboxItem>
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <span class="inline-flex">

                        <!-- Sort -->
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                as-child>
                                <Button as="button" type="button" variant="secondary" size="default" class="cursor-pointer">
                                    <ArrowUpDown />
                                    <span>Sort</span>
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="start" class="w-48">

                                <!-- Label -->
                                <DropdownMenuLabel>
                                    Sort by
                                </DropdownMenuLabel>

                                <DropdownMenuRadioGroup :model-value="sortBy" @update:model-value="setSortBy">
                                    <DropdownMenuRadioItem value="name" @select.prevent>Name</DropdownMenuRadioItem>
                                    <DropdownMenuRadioItem value="type" @select.prevent>Type</DropdownMenuRadioItem>
                                    <DropdownMenuRadioItem
                                        value="size"
                                        @select.prevent>
                                        Size
                                    </DropdownMenuRadioItem>
                                    <DropdownMenuRadioItem value="created_at" @select.prevent>Created</DropdownMenuRadioItem>
                                </DropdownMenuRadioGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </span>

                    <!-- Toggle sort direction -->
                    <Button aria-label="Toggle sort direction" title="Toggle sort direction" type="button" variant="secondary" size="xs" class="cursor-pointer" @click.exact="setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')">
                        <ArrowDownAZ v-if="sortDirection === 'asc'" />
                        <ArrowUpAZ v-else />
                        <span class="sr-only">Toggle sort direction</span>
                        <span>{{ sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
                    </Button>

                    <!-- Change library view -->
                    <Button aria-label="Change library view" title="Change library view" as="button" type="button" variant="secondary" size="default" @click.exact="setLibraryView(libraryView === 'grid' ? 'table' : 'grid')">
                        <Grid2X2 v-if="libraryView === 'grid'" />
                        <List v-else />
                        <span class="sr-only">Change library view</span>
                        <span>{{ libraryView === 'grid' ? 'Grid' : 'Table' }}</span>
                    </Button>
                </div>
                <div class="flex gap-2">

                    <!-- New Folder -->
                    <Button type="button" variant="primary" size="default" @click.exact="openNewFolder()">
                        <FolderPlus />
                        <span>New Folder</span>
                    </Button>

                    <!-- Upload File -->
                    <Button type="button" variant="secondary" size="default" @click.exact="openFilePicker">
                        <FileUp />
                        <span>Upload File</span>
                    </Button>
                </div>
                <form v-if="newFolderOpen" class="flex flex-wrap items-center gap-2" @submit.prevent="createFolder">
                    <input
                        v-model="folderName"
                        type="text"
                        required
                        maxlength="255"
                        placeholder="Folder name"
                        aria-label="Folder name">

                    <!-- Save -->
                    <Button type="submit" variant="primary" size="default">
                        <span>Save</span>
                    </Button>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" @click.exact="closeNewFolder">
                        <span>Cancel</span>
                    </Button>
                </form>
                <input
                    ref="fileInput"
                    type="file"
                    multiple
                    hidden
                    @change="receiveFiles">
                <input
                    ref="folderInput"
                    type="file"
                    multiple
                    webkitdirectory=""
                    hidden
                    @change="receiveFiles">
                <p role="status" class="text-sm text-foreground-muted">{{ notice }}</p>
                <div :class="libraryView === 'grid' ? 'grid grid-cols-2 gap-4' : 'flex flex-col gap-1'">
                    <div
                        v-for="item in items"
                        :key="item.uid"
                        class="demo-row rounded border border-border"
                        :data-state="selectedUids.includes(item.uid) ? 'selected' : undefined">
                        <div>
                            <strong>{{ item.name }}</strong>
                            <div>
                                <span>{{ item.type }}</span>
                                <span> · {{ item.size }} bytes</span>
                            </div>
                        </div>

                        <!-- Toggle file selection -->
                        <Button aria-label="Toggle file selection" title="Toggle file selection" type="button" :variant="selectedUids.includes(item.uid) ? 'secondary' : 'ghost'" size="default" @click.exact="toggleSelection(item.uid)">
                            <SquareCheck v-if="selectedUids.includes(item.uid)" />
                            <Square v-else />
                            <span class="sr-only">Toggle file selection</span>
                            <span>{{ selectedUids.includes(item.uid) ? 'Selected' : 'Select' }}</span>
                        </Button>
                    </div>
                </div>
                <p v-if="!items.length">No matching demo files.</p>
                <footer class="flex flex-wrap items-center gap-2" style="padding: 18px 2px 5px 29px">
                    <span>{{ selectedUids.length }} of {{ items.length }} selected</span>

                    <!-- Deselect All -->
                    <Button v-if="allSelected" key="button-1" type="button" variant="secondary" size="default" @click.exact="clearSelection()">
                        <Square />
                        <span>Deselect All</span>
                    </Button>

                    <!-- Select All -->
                    <Button v-else key="button-2" type="button" variant="secondary" size="default" @click.exact="selectAll()">
                        <SquareCheck />
                        <span>Select All</span>
                    </Button>
                    <ButtonGroup v-if="isTrash" key="button-group-1">

                        <!-- Restore -->
                        <Button type="button" variant="secondary" size="default" @click.exact="restoreSelection()">
                            <RotateCcw />
                            <span>Restore</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button type="button" variant="destructive" size="default" @click.exact="deleteSelection()">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </ButtonGroup>
                    <ButtonGroup v-else
                                 key="button-group-2">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="default" @click.exact="moveToTrash()">
                            <Trash2 />
                            <span class="sm:not-sr-only">Move to Trash</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Clear selection -->
                    <Button type="button" variant="ghost" size="default" aria-label="Clear selection" @click.exact="clearSelection()">
                        <X />
                        <span>Clear selection</span>
                    </Button>
                </footer>
            </main>
            <div v-if="detailsSidebarOpen" id="library-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">

                <!-- Details Sidebar -->
                <Sidebar side="right" collapsible="none" size="default" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border">
                    <SidebarHeader class="flex-row items-center justify-end" style="padding: 2px 23px 14px 8px">

                        <!-- Close details -->
                        <Button type="button" variant="ghost" size="default" aria-label="Close details" @click.exact="closeDetailsSidebar">
                            <X />
                            <span>Close details</span>
                        </Button>
                    </SidebarHeader>

                    <SidebarContent class="gap-4" style="padding: 29px 3px 7px 17px">
                        <template v-if="selectedFile">
                            <h3>{{ selectedFile.name }}</h3>
                            <div>
                                <span>Type</span>
                                <strong>{{ selectedFile.type }}</strong>
                            </div>
                            <div>
                                <span>Size</span>
                                <strong>{{ selectedFile.size }} bytes</strong>
                            </div>
                        </template>

                        <p v-else>Select a file to inspect it.</p>
                    </SidebarContent>

                    <SidebarFooter>

                        <!-- Toggle trash view -->
                        <Button aria-label="Toggle trash view" title="Toggle trash view" type="button" variant="secondary" size="default" @click.exact="toggleTrash">
                            <Trash2 />
                            <span class="sr-only">Toggle trash view</span>
                            <span>{{ isTrash ? 'Browse library' : 'Browse trash' }}</span>
                        </Button>
                    </SidebarFooter>
                </Sidebar>

            </div>
        </div>
    </SidebarProvider>
</template>

<style scoped>
.rule-sandbox {
    min-height: 600px;
    overflow: auto;
}

.demo-controls {
    padding: 7px 31px 3px 11px;
    margin-bottom: 19px;
}

.demo-row {
    padding: 4px 23px 17px 6px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 9px;
}

.demo-row[data-state='selected'] {
    outline: 2px solid var(--primary);
}
</style>
