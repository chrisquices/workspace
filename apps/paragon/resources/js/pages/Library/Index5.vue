<script setup lang="ts">
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider } from "workspace-packages/ui/sidebar";
import { computed, reactive, ref } from "vue";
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

interface FolderNode {
    id: string
    label: string
}

// region --- Library data ---------------------------------------------------------------------------------------------
const library = reactive({
    items: [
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
    ] as DemoItem[],
    isTrash: false,
    notice: "Choose a menu or button. All changes stay on this page.",
    view: "grid" as "grid" | "table",

    toggleTrash() {
        library.isTrash = !library.isTrash;

        selection.clear();
    },

    setView(value: "grid" | "table") {
        library.view = value;
    },

    receiveFiles(event: Event) {
        const input = event.target as HTMLInputElement;

        for (const file of Array.from(input.files ?? [])) {
            let type = "document";

            if (file.type.startsWith("image/")) {
                type = "image";
            } else if (file.type.startsWith("audio/")) {
                type = "audio";
            }

            library.items.push({
                uid: crypto.randomUUID(),
                name: file.name,
                type: type,
                size: file.size,
                created_at: Date.now(),
                trashed: false,
            });
        }

        library.notice = `Added ${input.files?.length ?? 0} local files`;
        input.value = "";
    },
});

const fileInput = ref<HTMLInputElement | null>(null);
const folderInput = ref<HTMLInputElement | null>(null);
const uploads = reactive({
    openFilePicker() { fileInput.value?.click(); },

    openFolderPicker() { folderInput.value?.click(); },
});

const selection = reactive({
    uids: [] as string[],

    clear() { selection.uids = []; },

    toggle(uid: string) {
        selection.uids = selection.uids.includes(uid)
            ? selection.uids.filter(function (value) { return (value !== uid); })
            : [...selection.uids, uid];
        details.uid = uid;
    },

    selectAll() { selection.uids = items.value.map(function (item) { return (item.uid); }); },

    delete() {
        library.items = library.items.filter(function (item) { return (!selection.uids.includes(item.uid)); });
        library.notice = "Deleted selected demo items";

        selection.clear();
    },

    restore() {
        for (const item of library.items) {
            if (selection.uids.includes(item.uid)) {
                item.trashed = false;
            }
        }

        library.notice = "Restored selected demo items";

        selection.clear();
    },

    moveToTrash() {
        for (const item of library.items) {
            if (selection.uids.includes(item.uid)) {
                item.trashed = true;
            }
        }

        library.notice = "Moved selected demo items to Trash";

        selection.clear();
    },
});

const allSelected = computed(() => items.value.length > 0 && items.value.every(function (item) { return (selection.uids.includes(item.uid)); }));
const details = reactive({
    open: true,
    uid: "image-1",

    toggle() { details.open = !details.open; },

    close() { details.open = false; },
});

const selectedFile = computed(() => library.items.find(function (item) { return (item.uid === details.uid); }));
const folders = reactive({
    name: "",
    newOpen: false,
    current: "/",
    expanded: ["/"],
    nodes: [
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
    ],

    openNew() { folders.newOpen = true; },

    closeNew() { folders.newOpen = false; },

    create() {
        const name = folders.name.trim();

        if (!name) return;

        folders.nodes[0].children.push({
            id: crypto.randomUUID(),
            label: name,
        });

        folders.name = "";
        folders.newOpen = false;
        library.notice = `Created folder ${name}`;
    },

    open(node: FolderNode) {
        folders.current = node.id;
        library.notice = `Opened ${node.label}`;
    },
});

const filters = reactive({
    groups: [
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
    ],
    selected: null as string[] | null,

    setAll() { filters.selected = null; },

    setChecked(keys: string[], checked: boolean | "indeterminate") {
        const next = new Set(checkedFileTypeKeys.value);

        for (const key of keys) {
            if (checked === true) {
                next.add(key);
            } else {
                next.delete(key);
            }
        }

        filters.selected = [...next];
    },

    groupState(keys: string[]): boolean | "indeterminate" {
        const count = keys.filter(function (key) { return (checkedFileTypeKeys.value.has(key)); }).length;

        if (count === keys.length) return true;
        if (count === 0) return false;

        return "indeterminate";
    },
});

const checkedFileTypeKeys = computed(() => new Set(filters.selected ?? ["folder", "image", "audio", "document"]));
const sorting = reactive({
    by: "name" as "name" | "type" | "size" | "created_at",
    direction: "asc" as "asc" | "desc",

    setBy(value: unknown) {
        if (value === "name" || value === "type" || value === "size" || value === "created_at") {
            sorting.by = value;
        }
    },

    setDirection(value: "asc" | "desc") { sorting.direction = value; },
});

const items = computed(() => library.items
    .filter(function (item) { return (item.trashed === library.isTrash && (filters.selected === null || filters.selected.includes(item.type))); })
    .sort(function (a, b) {
        const left = a[sorting.by];
        const right = b[sorting.by];
        const comparison = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right));

        return comparison * (sorting.direction === "asc" ? 1 : -1);
    }),
);
// endregion

</script>

<template>
    <SidebarProvider class="rule-sandbox min-h-0 w-full">
        <div class="flex min-h-0 w-full overflow-auto" data-demo-padding="1">

            <!-- Right Sidebar -->
            <Sidebar size="default" class="shrink-0 border-r border-border" collapsible="none">
                <SidebarHeader class="flex-row items-center justify-between gap-4" data-demo-padding="2">
                    <h1 class="font-semibold">Library</h1>

                    <!-- Thing -->
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            as-child
                            :disabled="library.isTrash">
                            <Button type="button" variant="ghost" size="default" :disabled="library.isTrash" title="Thing" aria-label="Thing">
                                <Plus />
                                <span>Thing</span>
                            </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end">

                            <!-- New Folder -->
                            <DropdownMenuItem @select="folders.openNew()">
                                <FolderPlus />
                                <span>New Folder</span>
                            </DropdownMenuItem>

                            <!-- Upload File -->
                            <DropdownMenuItem @select="uploads.openFilePicker()">
                                <FileUp />
                                <span>Upload File</span>
                            </DropdownMenuItem>

                            <!-- Upload Folder -->
                            <DropdownMenuItem @select="uploads.openFolderPicker()">
                                <FolderUp />
                                <span>Upload Folder</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </SidebarHeader>

                <SidebarContent data-library-folder-tree>
                    <Tree v-model:expanded-ids="folders.expanded" v-model:selected-node-id="folders.current" :nodes="folders.nodes" @activate="folders.open" />
                </SidebarContent>

                <SidebarFooter data-demo-padding="3">

                    <!-- Toggle trash view -->
                    <Button type="button" :variant="library.isTrash ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" title="Toggle trash view" aria-label="Toggle trash view" @click.exact="library.toggleTrash">
                        <Trash2 />
                        <span class="sr-only">Toggle trash view</span>
                        <span>{{ library.isTrash ? 'Back to Library' : 'Trash' }}</span>
                    </Button>
                </SidebarFooter>
            </Sidebar>

            <main class="min-w-0 flex-1" data-demo-padding="4">
                <h2>{{ library.isTrash ? 'Trash' : 'Library' }} / rule sandbox</h2>
                <div class="demo-controls flex flex-wrap items-center gap-3">

                    <!-- Toggle details sidebar -->
                    <Button type="button" variant="secondary" size="default" title="Toggle details sidebar" aria-label="Toggle details sidebar" @click.exact="details.toggle()">
                        <Info />
                        <span>Toggle details sidebar</span>
                    </Button>

                    <!-- Trigger -->
                    <DropdownMenu>
                        <DropdownMenuTrigger as-child>
                            <Button type="button" variant="secondary" size="xs" title="Trigger" aria-label="Trigger">
                                <Filter />
                                <span class="sr-only">Trigger</span>
                                <span>{{ filters.selected === null ? 'All file types' : 'File types' }}</span>
                                <ChevronDown />
                            </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="start" class="max-h-80 w-48 overflow-y-auto">

                            <!-- All file types -->
                            <DropdownMenuCheckboxItem :model-value="filters.selected === null ? true : 'indeterminate'" @select.prevent @update:model-value="filters.setAll">
                                <template v-if="filters.selected?.length" #indicator-icon>
                                    <Minus />
                                </template>
                                <span>All file types</span>
                            </DropdownMenuCheckboxItem>

                            <!-- Folders -->
                            <DropdownMenuCheckboxItem :model-value="checkedFileTypeKeys.has('folder')" @select.prevent @update:model-value="filters.setChecked(['folder'], $event)">
                                <span>Folders</span>
                            </DropdownMenuCheckboxItem>

                            <DropdownMenuGroup v-for="group in filters.groups" :key="group.type">

                                <!-- Select a file type group -->
                                <DropdownMenuCheckboxItem :model-value="filters.groupState(group.formats.map(format => format.key))" @select.prevent @update:model-value="filters.setChecked(group.formats.map(format => format.key), $event)">
                                    <template v-if="filters.groupState(group.formats.map(format => format.key)) === 'indeterminate'" #indicator-icon>
                                        <Minus />
                                    </template>
                                    <span class="sr-only">Select a file type group</span>
                                    <span>{{ group.label }}</span>
                                </DropdownMenuCheckboxItem>

                                <!-- Select an individual file type -->
                                <DropdownMenuCheckboxItem
                                    v-for="format in group.formats"
                                    :key="format.key"
                                    class="ml-4"
                                    :model-value="checkedFileTypeKeys.has(format.key)"
                                    @select.prevent
                                    @update:model-value="filters.setChecked([format.key], $event)">
                                    <span class="sr-only">Select an individual file type</span>
                                    <span>{{ format.label }}</span>
                                </DropdownMenuCheckboxItem>
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <span class="inline-flex">

                        <!-- Sort -->
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                as-child>
                                <Button as="button" type="button" variant="secondary" size="default" class="cursor-pointer" title="Sort" aria-label="Sort">
                                    <ArrowUpDown />
                                    <span>Sort</span>
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="start" class="w-48">

                                <!-- Label -->
                                <DropdownMenuLabel>
                                    Sort by
                                </DropdownMenuLabel>

                                <!-- Choose the sort field -->
                                <DropdownMenuRadioGroup :model-value="sorting.by" @update:model-value="sorting.setBy">
                                    <DropdownMenuRadioItem value="name" @select.prevent>Name</DropdownMenuRadioItem>
                                    <DropdownMenuRadioItem value="type" @select.prevent>Type</DropdownMenuRadioItem>
                                    <DropdownMenuRadioItem value="size" @select.prevent>Size</DropdownMenuRadioItem>
                                    <DropdownMenuRadioItem value="created_at" @select.prevent>Created</DropdownMenuRadioItem>
                                </DropdownMenuRadioGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </span>

                    <!-- Toggle sort direction -->
                    <Button type="button" variant="secondary" size="xs" class="cursor-pointer" title="Toggle sort direction" aria-label="Toggle sort direction" @click.exact="sorting.setDirection(sorting.direction === 'asc' ? 'desc' : 'asc')">
                        <ArrowDownAZ v-if="sorting.direction === 'asc'" />
                        <ArrowUpAZ v-else />
                        <span class="sr-only">Toggle sort direction</span>
                        <span>{{ sorting.direction === 'asc' ? 'Ascending' : 'Descending' }}</span>
                    </Button>

                    <!-- Change library view -->
                    <Button as="button" type="button" variant="secondary" size="default" title="Change library view" aria-label="Change library view" @click.exact="library.setView(library.view === 'grid' ? 'table' : 'grid')">
                        <Grid2X2 v-if="library.view === 'grid'" />
                        <List v-else />
                        <span class="sr-only">Change library view</span>
                        <span>{{ library.view === 'grid' ? 'Grid' : 'Table' }}</span>
                    </Button>
                </div>

                <div class="flex gap-2">

                    <!-- New Folder -->
                    <Button type="button" variant="primary" size="default" title="New Folder" aria-label="New Folder" @click.exact="folders.openNew()">
                        <FolderPlus />
                        <span>New Folder</span>
                    </Button>

                    <!-- Upload File -->
                    <Button type="button" variant="secondary" size="default" title="Upload File" aria-label="Upload File" @click.exact="uploads.openFilePicker">
                        <FileUp />
                        <span>Upload File</span>
                    </Button>
                </div>

                <form v-if="folders.newOpen" class="flex flex-wrap items-center gap-2" @submit.prevent="folders.create">
                    <input
                        type="text"
                        v-model="folders.name"
                        placeholder="Folder name"
                        required
                        maxlength="255"
                        aria-label="Folder name">

                    <!-- Save -->
                    <Button type="submit" variant="primary" size="default" title="Save" aria-label="Save">
                        <span>Save</span>
                    </Button>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" title="Cancel" aria-label="Cancel" @click.exact="folders.closeNew">
                        <span>Cancel</span>
                    </Button>
                </form>

                <input
                    ref="fileInput"
                    type="file"
                    multiple
                    hidden
                    @change="library.receiveFiles">

                <input
                    ref="folderInput"
                    type="file"
                    multiple
                    webkitdirectory=""
                    hidden
                    @change="library.receiveFiles">

                <p class="text-sm text-foreground-muted" role="status">{{ library.notice }}</p>
                <div :class="library.view === 'grid' ? 'grid grid-cols-2 gap-4' : 'flex flex-col gap-1'">
                    <div
                        v-for="item in items"
                        :key="item.uid"
                        class="demo-row rounded border border-border"
                        :data-state="selection.uids.includes(item.uid) ? 'selected' : undefined">
                        <div>
                            <strong>{{ item.name }}</strong>
                            <div>
                                <span>{{ item.type }}</span>
                                <span> · {{ item.size }} bytes</span>
                            </div>
                        </div>

                        <!-- Toggle file selection -->
                        <Button type="button" :variant="selection.uids.includes(item.uid) ? 'secondary' : 'ghost'" size="default" title="Toggle file selection" aria-label="Toggle file selection" @click.exact="selection.toggle(item.uid)">
                            <SquareCheck v-if="selection.uids.includes(item.uid)" />
                            <Square v-else />
                            <span class="sr-only">Toggle file selection</span>
                            <span>{{ selection.uids.includes(item.uid) ? 'Selected' : 'Select' }}</span>
                        </Button>
                    </div>
                </div>

                <p v-if="!items.length">No matching demo files.</p>
                <footer class="flex flex-wrap items-center gap-2" data-demo-padding="5">
                    <span>{{ selection.uids.length }} of {{ items.length }} selected</span>

                    <!-- Deselect All -->
                    <Button v-if="allSelected" key="button-1" type="button" variant="secondary" size="default" title="Deselect All" aria-label="Deselect All" @click.exact="selection.clear()">
                        <Square />
                        <span>Deselect All</span>
                    </Button>

                    <!-- Select All -->
                    <Button v-else key="button-2" type="button" variant="secondary" size="default" title="Select All" aria-label="Select All" @click.exact="selection.selectAll()">
                        <SquareCheck />
                        <span>Select All</span>
                    </Button>

                    <ButtonGroup v-if="library.isTrash" key="button-group-1">

                        <!-- Restore -->
                        <Button type="button" variant="secondary" size="default" title="Restore" aria-label="Restore" @click.exact="selection.restore()">
                            <RotateCcw />
                            <span>Restore</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button type="button" variant="destructive" size="default" title="Delete permanently" aria-label="Delete permanently" @click.exact="selection.delete()">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </ButtonGroup>

                    <ButtonGroup v-else key="button-group-2">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="default" title="Move to Trash" aria-label="Move to Trash" @click.exact="selection.moveToTrash()">
                            <Trash2 />
                            <span class="sm:not-sr-only">Move to Trash</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Clear selection -->
                    <Button type="button" variant="ghost" size="default" title="Clear selection" aria-label="Clear selection" @click.exact="selection.clear()">
                        <X />
                        <span>Clear selection</span>
                    </Button>
                </footer>
            </main>

            <div v-if="details.open" id="library-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">

                <!-- Details Sidebar -->
                <Sidebar size="default" side="right" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border" collapsible="none">
                    <SidebarHeader class="flex-row items-center justify-end" data-demo-padding="6">

                        <!-- Close details -->
                        <Button type="button" variant="ghost" size="default" title="Close details" aria-label="Close details" @click.exact="details.close">
                            <X />
                            <span>Close details</span>
                        </Button>
                    </SidebarHeader>

                    <SidebarContent class="gap-4" data-demo-padding="7">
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
                        <Button type="button" variant="secondary" size="default" title="Toggle trash view" aria-label="Toggle trash view" @click.exact="library.toggleTrash">
                            <Trash2 />
                            <span class="sr-only">Toggle trash view</span>
                            <span>{{ library.isTrash ? 'Browse library' : 'Browse trash' }}</span>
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

[data-demo-padding="1"] {
    padding: 3px 11px 19px 2px;
}

[data-demo-padding="2"] {
    padding: 3px 17px 22px 5px;
}

[data-demo-padding="3"] {
    padding: 21px 2px 4px 15px;
}

[data-demo-padding="4"] {
    padding: 27px 4px 9px 23px;
}

[data-demo-padding="5"] {
    padding: 18px 2px 5px 29px;
}

[data-demo-padding="6"] {
    padding: 2px 23px 14px 8px;
}

[data-demo-padding="7"] {
    padding: 29px 3px 7px 17px;
}
</style>
