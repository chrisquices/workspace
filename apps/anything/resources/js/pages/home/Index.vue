<script setup lang="ts">
import {
    Archive,
    ArrowDownToLine,
    ArrowLeft,
    Check,
    ChevronLeft,
    ChevronRight,
    Cloud,
    FolderHeart,
    Grid2X2,
    Heart,
    Image as ImageIcon,
    Images,
    Info,
    LayoutGrid,
    List,
    Play,
    Plus,
    Search,
    SlidersHorizontal,
    Sparkles,
    Trash2,
    Upload,
    Video,
    X,
} from '@lucide/vue';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from 'workspace-packages/ui/avatar';
import { Badge } from 'workspace-packages/ui/badge';
import { Button } from 'workspace-packages/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from 'workspace-packages/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from 'workspace-packages/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from 'workspace-packages/ui/dropdown-menu';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from 'workspace-packages/ui/empty';
import {
    Grid,
    GridItem,
    GridItemContent,
    GridItemLabel,
    GridItemOverlay,
} from 'workspace-packages/ui/grid';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import {
    Page,
    PageSection,
    PageSectionContent,
    PageSectionHeading,
    PageSectionHeadingActions,
    PageSectionHeadingTitle,
} from 'workspace-packages/ui/page';
import { Progress } from 'workspace-packages/ui/progress';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from 'workspace-packages/ui/sheet';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupAction,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    SidebarSeparator,
    SidebarTrigger,
} from 'workspace-packages/ui/sidebar';
import { VideoPlayer } from 'workspace-packages/ui/video-player';
type Section =
    | 'Photos'
    | 'Albums'
    | 'Favorites'
    | 'Videos'
    | 'Archive'
    | 'Trash';
type MediaType = 'photo' | 'video';
type SortOrder = 'newest' | 'oldest' | 'name';
interface MediaItem {
    id: number;
    title: string;
    src: string;
    type: MediaType;
    group: string;
    date: string;
    location: string;
    size: string;
    favorite: boolean;
    archived: boolean;
    trashed: boolean;
    videoSrc?: string;
}
interface Album {
    id: number;
    name: string;
    description: string;
    itemIds: number[];
}
const photo = function (id: string, width = 1200) {
    return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
};
const sampleVideo =
    'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const seed = function (
    id: number,
    title: string,
    imageId: string,
    group: string,
    date: string,
    location: string,
    type: MediaType = 'photo',
    favorite = false,
): MediaItem {
    return {
        id,
        title,
        src: photo(imageId),
        type,
        group,
        date,
        location,
        size: type === 'video' ? '18.2 MB' : '4.2 MB',
        favorite,
        archived: false,
        trashed: false,
        videoSrc: type === 'video' ? sampleVideo : undefined,
    };
};
const media = ref<MediaItem[]>([
    seed(
        1,
        'Golden hour in the hills',
        'photo-1470770841072-f978cf4d019e',
        'Today',
        'Oct 8, 2026 · 5:42 PM',
        'Lake Bled, Slovenia',
        'photo',
        true,
    ),
    seed(
        2,
        'A quiet morning',
        'photo-1441974231531-c6227db76b6e',
        'Today',
        'Oct 8, 2026 · 9:18 AM',
        'Triglav National Park',
    ),
    seed(
        3,
        'Into the blue',
        'photo-1501785888041-af3ef285b470',
        'Today',
        'Oct 8, 2026 · 8:56 AM',
        'Lake Bled, Slovenia',
    ),
    seed(
        4,
        'Little details',
        'photo-1490750967868-88aa4486c946',
        'Today',
        'Oct 8, 2026 · 8:35 AM',
        'Bled, Slovenia',
        'photo',
        true,
    ),
    seed(
        5,
        'Fields of gold',
        'photo-1470252649378-9c29740c9fa8',
        'Yesterday',
        'Oct 7, 2026 · 6:04 PM',
        'Bohinj, Slovenia',
    ),
    seed(
        6,
        'The long way home',
        'photo-1464822759023-fed622ff2c3b',
        'Yesterday',
        'Oct 7, 2026 · 3:21 PM',
        'Julian Alps, Slovenia',
        'photo',
        true,
    ),
    seed(
        7,
        'Mountain air',
        'photo-1500534623283-312aade485b7',
        'Yesterday',
        'Oct 7, 2026 · 2:13 PM',
        'Julian Alps, Slovenia',
    ),
    seed(
        8,
        'Soft light',
        'photo-1433086966358-54859d0ed716',
        'Yesterday',
        'Oct 7, 2026 · 11:38 AM',
        'Vintgar Gorge, Slovenia',
    ),
    seed(
        9,
        'Garden in motion',
        'photo-1487530811176-3780de880c2d',
        'Earlier this week',
        'Oct 6, 2026 · 4:19 PM',
        'Ljubljana, Slovenia',
        'video',
        true,
    ),
    seed(
        10,
        'Coastal afternoon',
        'photo-1507525428034-b723cf961d3e',
        'Earlier this week',
        'Oct 6, 2026 · 2:03 PM',
        'Piran, Slovenia',
    ),
    seed(
        11,
        'Weekend escape',
        'photo-1447752875215-b2761acb3c5d',
        'Earlier this week',
        'Oct 5, 2026 · 10:43 AM',
        'Slovenia',
    ),
    seed(
        12,
        'Sun on the water',
        'photo-1500534314209-a25ddb2bd429',
        'Earlier this week',
        'Oct 5, 2026 · 8:28 AM',
        'Piran, Slovenia',
        'photo',
        true,
    ),
    seed(
        13,
        'Slow mornings',
        'photo-1445116572660-236099ec97a0',
        'September',
        'Sep 27, 2026 · 9:40 AM',
        'Home',
    ),
    seed(
        14,
        'Wildflowers',
        'photo-1468327768560-75b778cbb551',
        'September',
        'Sep 23, 2026 · 4:11 PM',
        'Bohinj, Slovenia',
        'video',
    ),
    seed(
        15,
        'Blue hour',
        'photo-1519681393784-d120267933ba',
        'September',
        'Sep 18, 2026 · 7:12 PM',
        'Julian Alps, Slovenia',
        'photo',
        true,
    ),
    seed(
        16,
        'A place to pause',
        'photo-1426604966848-d7adac402bff',
        'September',
        'Sep 14, 2026 · 3:15 PM',
        'Slovenia',
    ),
]);
const albums = ref<Album[]>([
    {
        id: 1,
        name: 'The great outdoors',
        description: 'Trails, peaks & open skies',
        itemIds: [1, 2, 3, 6, 7, 8],
    },
    {
        id: 2,
        name: 'Little moments',
        description: 'The everyday favorites',
        itemIds: [4, 9, 13, 14],
    },
    {
        id: 3,
        name: 'By the water',
        description: 'A slower kind of day',
        itemIds: [1, 3, 10, 12],
    },
]);
const primaryNav = [
    { label: 'Photos' as Section, icon: Images },
    { label: 'Albums' as Section, icon: Grid2X2 },
    { label: 'Favorites' as Section, icon: Heart },
    { label: 'Videos' as Section, icon: Video },
];
const secondaryNav = [
    { label: 'Archive' as Section, icon: Archive },
    { label: 'Trash' as Section, icon: Trash2 },
];
const mediaFilters: { value: 'all' | MediaType; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'photo', label: 'Photos' },
    { value: 'video', label: 'Videos' },
];
const sortOptions: { value: SortOrder; label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'name', label: 'Name A–Z' },
];
const activeSection = ref<Section>('Photos');
const isClientReady = ref(false);
const selectedAlbumId = ref<number | null>(null);
const mediaFilter = ref<'all' | MediaType>('all');
const sortOrder = ref<SortOrder>('newest');
const searchQuery = ref('');
const compactView = ref(false);
const selectedIds = ref<number[]>([]);
const activeMediaId = ref<number | null>(null);
const detailsOpen = ref(false);
const albumDialogOpen = ref(false);
const addToAlbumDialogOpen = ref(false);
const newAlbumName = ref('');
const newAlbumDescription = ref('');
const toastMessage = ref('');
const uploadedUrls: string[] = [];
let toastTimeout: ReturnType<typeof setTimeout> | undefined;
let addedDarkClass = false;
let nextMediaId = 17;
let nextAlbumId = 4;
const currentAlbum = computed(function () {
    return albums.value.find(function (album) {
        return album.id === selectedAlbumId.value;
    });
});
const activeMedia = computed(function () {
    return media.value.find(function (item) {
        return item.id === activeMediaId.value;
    });
});
const videoSources = computed(function () {
    return activeMedia.value?.videoSrc
        ? [{ src: activeMedia.value.videoSrc }]
        : [];
});
const photoCount = computed(function () {
    return media.value.filter(function (item) {
        return !item.trashed && !item.archived && item.type === 'photo';
    }).length;
});
const videoCount = computed(function () {
    return media.value.filter(function (item) {
        return !item.trashed && !item.archived && item.type === 'video';
    }).length;
});
const favoriteCount = computed(function () {
    return media.value.filter(function (item) {
        return item.favorite && !item.trashed && !item.archived;
    }).length;
});
const visibleMedia = computed(function () {
    const query = searchQuery.value.trim().toLowerCase();
    const items = media.value.filter(function (item) {
        if (activeSection.value === 'Trash') {
            return item.trashed && matchesSearch(item, query);
        }
        if (activeSection.value === 'Archive') {
            return item.archived && !item.trashed && matchesSearch(item, query);
        }
        if (item.trashed || item.archived) {
            return false;
        }
        if (activeSection.value === 'Favorites' && !item.favorite) {
            return false;
        }
        if (activeSection.value === 'Videos' && item.type !== 'video') {
            return false;
        }
        if (
            activeSection.value === 'Albums' &&
            currentAlbum.value &&
            !currentAlbum.value.itemIds.includes(item.id)
        ) {
            return false;
        }
        if (
            activeSection.value === 'Photos' &&
            mediaFilter.value !== 'all' &&
            item.type !== mediaFilter.value
        ) {
            return false;
        }

        return matchesSearch(item, query);
    });

    if (sortOrder.value === 'name') {
        return items.sort(function (first, second) {
            return first.title.localeCompare(second.title);
        });
    }
    if (sortOrder.value === 'oldest') {
        return items.reverse();
    }

    return items;
});
const groupedMedia = computed(function () {
    if (
        activeSection.value !== 'Photos' ||
        searchQuery.value ||
        sortOrder.value !== 'newest'
    ) {
        return visibleMedia.value.length
            ? [{ title: '', items: visibleMedia.value }]
            : [];
    }

    return [
        ...new Set(
            visibleMedia.value.map(function (item) {
                return item.group;
            }),
        ),
    ].map(function (title) {
        return {
            title,
            items: visibleMedia.value.filter(function (item) {
                return item.group === title;
            }),
        };
    });
});
const visibleAlbums = computed(function () {
    return albums.value.filter(function (album) {
        return album.name
            .toLowerCase()
            .includes(searchQuery.value.toLowerCase());
    });
});
const activeMediaIndex = computed(function () {
    return visibleMedia.value.findIndex(function (item) {
        return item.id === activeMediaId.value;
    });
});
const sectionTitle = computed(function () {
    return currentAlbum.value?.name ?? activeSection.value;
});
const sectionSubtitle = computed(function () {
    return (
        currentAlbum.value?.description ??
        {
            Photos: 'Every moment, beautifully kept.',
            Albums: 'Your stories, gathered together.',
            Favorites: 'The moments you love most.',
            Videos: 'Your memories in motion.',
            Archive: 'Tucked away, still close by.',
            Trash: 'Recently removed items live here.',
        }[activeSection.value]
    );
});
const emptyTitle = computed(function () {
    if (searchQuery.value) return 'No memories found';
    if (activeSection.value === 'Trash') return 'Your trash is empty';
    if (activeSection.value === 'Archive') return 'Nothing in archive';

    return 'No media here yet';
});
const emptyDescription = computed(function () {
    return searchQuery.value
        ? 'Try a different search.'
        : 'Upload photos and videos to start your collection.';
});
function matchesSearch(item: MediaItem, query: string): boolean {
    return (
        !query ||
        `${item.title} ${item.location} ${item.group}`
            .toLowerCase()
            .includes(query)
    );
}
function notify(message: string): void {
    toastMessage.value = message;

    if (toastTimeout) {
        clearTimeout(toastTimeout);
    }

    toastTimeout = setTimeout(function () {
        toastMessage.value = '';
    }, 3200);
}
function navigate(section: Section): void {
    activeSection.value = section;
    selectedAlbumId.value = null;
    selectedIds.value = [];
    searchQuery.value = '';
    mediaFilter.value = 'all';
}
function toggleSelection(id: number): void {
    selectedIds.value = selectedIds.value.includes(id)
        ? selectedIds.value.filter(function (selectedId) {
              return selectedId !== id;
          })
        : [...selectedIds.value, id];
}
function openMedia(item: MediaItem): void {
    if (selectedIds.value.length) {
        toggleSelection(item.id);

        return;
    }

    activeMediaId.value = item.id;
    detailsOpen.value = false;
}
function moveViewer(direction: -1 | 1): void {
    if (!visibleMedia.value.length) {
        return;
    }

    activeMediaId.value =
        visibleMedia.value[
            (activeMediaIndex.value + direction + visibleMedia.value.length) %
                visibleMedia.value.length
        ]?.id ?? null;
}
function toggleFavorite(ids: number[]): void {
    const shouldFavorite = ids.some(function (id) {
        return !media.value.find(function (item) {
            return item.id === id;
        })?.favorite;
    });
    media.value = media.value.map(function (item) {
        return ids.includes(item.id)
            ? { ...item, favorite: shouldFavorite }
            : item;
    });
    notify(shouldFavorite ? 'Added to favorites' : 'Removed from favorites');
}
function updateMedia(
    ids: number[],
    change: Partial<MediaItem>,
    message: string,
): void {
    media.value = media.value.map(function (item) {
        return ids.includes(item.id) ? { ...item, ...change } : item;
    });
    selectedIds.value = [];
    activeMediaId.value = null;
    detailsOpen.value = false;
    notify(message);
}
function removePermanently(ids: number[]): void {
    media.value = media.value.filter(function (item) {
        return !ids.includes(item.id);
    });
    albums.value = albums.value.map(function (album) {
        return {
            ...album,
            itemIds: album.itemIds.filter(function (id) {
                return !ids.includes(id);
            }),
        };
    });
    selectedIds.value = [];
    activeMediaId.value = null;
    detailsOpen.value = false;
    notify('Deleted permanently');
}
function createAlbum(): void {
    const name = newAlbumName.value.trim();

    if (!name) {
        return;
    }

    const album = {
        id: nextAlbumId++,
        name,
        description:
            newAlbumDescription.value.trim() || 'A collection of moments',
        itemIds: [...selectedIds.value],
    };
    albums.value = [album, ...albums.value];
    albumDialogOpen.value = false;
    newAlbumName.value = '';
    newAlbumDescription.value = '';
    selectedIds.value = [];
    activeSection.value = 'Albums';
    selectedAlbumId.value = album.id;
    notify('Album created');
}
function addToAlbum(albumId: number): void {
    const ids = selectedIds.value.length
        ? selectedIds.value
        : activeMediaId.value
          ? [activeMediaId.value]
          : [];
    albums.value = albums.value.map(function (album) {
        return album.id === albumId
            ? { ...album, itemIds: [...new Set([...album.itemIds, ...ids])] }
            : album;
    });
    addToAlbumDialogOpen.value = false;
    selectedIds.value = [];
    notify('Added to album');
}
function removeFromAlbum(id: number): void {
    if (!currentAlbum.value) {
        return;
    }

    albums.value = albums.value.map(function (album) {
        return album.id === currentAlbum.value?.id
            ? {
                  ...album,
                  itemIds: album.itemIds.filter(function (itemId) {
                      return itemId !== id;
                  }),
              }
            : album;
    });
    activeMediaId.value = null;
    notify('Removed from album');
}
function uploadFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter(function (file) {
        return file.type.startsWith('image/') || file.type.startsWith('video/');
    });

    if (!files.length) {
        return;
    }

    const added = files.map(function (file): MediaItem {
        const objectUrl = URL.createObjectURL(file);
        uploadedUrls.push(objectUrl);
        const isVideo = file.type.startsWith('video/');

        return {
            id: nextMediaId++,
            title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
            src: objectUrl,
            type: isVideo ? 'video' : 'photo',
            group: 'Recently added',
            date: 'Just now',
            location: 'Uploaded from this device',
            size: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
            favorite: false,
            archived: false,
            trashed: false,
            videoSrc: isVideo ? objectUrl : undefined,
        };
    });
    media.value = [...added, ...media.value];
    activeSection.value = 'Photos';
    selectedAlbumId.value = null;
    input.value = '';
    notify(`${added.length} added to your library`);
}
function downloadMedia(item: MediaItem): void {
    const link = document.createElement('a');
    link.href = item.videoSrc ?? item.src;
    link.download = item.title;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
    notify('Download started');
}
function openCreateAlbum(): void {
    albumDialogOpen.value = true;
}
function closeCreateAlbum(): void {
    albumDialogOpen.value = false;
}
function openAlbum(albumId: number): void {
    activeSection.value = 'Albums';
    selectedAlbumId.value = albumId;
    selectedIds.value = [];
}
function backToAlbums(): void {
    selectedAlbumId.value = null;
}
function chooseFilter(filter: 'all' | MediaType): void {
    mediaFilter.value = filter;
}
function chooseSort(sort: SortOrder): void {
    sortOrder.value = sort;
}
function showGrid(): void {
    compactView.value = false;
}
function showCompact(): void {
    compactView.value = true;
}
function clearSelection(): void {
    selectedIds.value = [];
}
function openAlbumPicker(): void {
    addToAlbumDialogOpen.value = true;
}
function closeViewer(): void {
    activeMediaId.value = null;
    detailsOpen.value = false;
}
function openDetails(): void {
    detailsOpen.value = true;
}
function openCreateFromPicker(): void {
    addToAlbumDialogOpen.value = false;
    albumDialogOpen.value = true;
}
function deleteSelected(): void {
    if (activeSection.value === 'Trash') removePermanently(selectedIds.value);
    else updateMedia(selectedIds.value, { trashed: true }, 'Moved to trash');
}
function deleteActive(): void {
    if (activeMediaId.value === null) return;
    if (activeSection.value === 'Trash') {
        removePermanently([activeMediaId.value]);
    } else {
        updateMedia([activeMediaId.value], { trashed: true }, 'Moved to trash');
    }
}
function openUpload(): void {
    document.getElementById('upload-input')?.click();
}
function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
        activeMediaId.value = null;
        selectedIds.value = [];
    }
    if (activeMediaId.value !== null && event.key === 'ArrowRight') {
        moveViewer(1);
    }
    if (activeMediaId.value !== null && event.key === 'ArrowLeft') {
        moveViewer(-1);
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.getElementById('library-search')?.focus();
    }
}
onMounted(function () {
    addedDarkClass = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.add('dark');
    window.addEventListener('keydown', onKeydown);
    isClientReady.value = true;
});
onUnmounted(function () {
    isClientReady.value = false;
    window.removeEventListener('keydown', onKeydown);

    if (addedDarkClass) document.documentElement.classList.remove('dark');

    uploadedUrls.forEach(function (url) {
        return URL.revokeObjectURL(url);
    });

    if (toastTimeout) {
        clearTimeout(toastTimeout);
    }
});
</script>

<template>
    <SidebarProvider
        v-if="isClientReady"
        class="dark min-h-svh bg-background text-foreground"
    >
        <!-- Library navigation -->
        <Sidebar collapsible="offcanvas" position="sticky">
            <SidebarHeader class="p-4">
                <div class="flex items-center gap-3 px-2 py-2">
                    <span
                        class="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"
                    >
                        <Sparkles class="size-5" />
                    </span>
                    <span class="text-lg font-semibold tracking-tight"
                        >memento</span
                    >
                </div>
            </SidebarHeader>

            <!-- Separator -->
            <SidebarSeparator />

            <!-- Navigation groups -->
            <SidebarContent>
                <!-- Library -->
                <SidebarGroup>
                    <!-- @source ../../../../../../shared/packages-js/ui/src/components/sidebar/SidebarGroupLabel.vue -->
                    <SidebarGroupLabel> Library </SidebarGroupLabel>

                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem
                                v-for="navItem in primaryNav"
                                :key="navItem.label"
                            >
                                <SidebarMenuButton
                                    type="button"
                                    :is-active="
                                        activeSection === navItem.label &&
                                        !selectedAlbumId
                                    "
                                    :tooltip="navItem.label"
                                    @click="navigate(navItem.label)"
                                >
                                    <component
                                        :is="navItem.icon"
                                        class="size-4"
                                    />
                                    <span>{{ navItem.label }}</span>
                                </SidebarMenuButton>

                                <SidebarMenuBadge
                                    v-if="navItem.label === 'Favorites'"
                                    >{{ favoriteCount }}</SidebarMenuBadge
                                >
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                <!-- Your albums -->
                <SidebarGroup>
                    <!-- @source ../../../../../../shared/packages-js/ui/src/components/sidebar/SidebarGroupLabel.vue -->
                    <SidebarGroupLabel> Your albums </SidebarGroupLabel>

                    <SidebarGroupAction @click="openCreateAlbum">
                        <Plus class="size-4" />
                    </SidebarGroupAction>

                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem
                                v-for="album in albums"
                                :key="album.id"
                            >
                                <SidebarMenuButton
                                    type="button"
                                    :is-active="selectedAlbumId === album.id"
                                    :tooltip="album.name"
                                    @click="openAlbum(album.id)"
                                >
                                    <Grid2X2 class="size-4" />
                                    <span class="truncate">
                                        {{ album.name }}
                                    </span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                <!-- More -->
                <SidebarGroup>
                    <!-- @source ../../../../../../shared/packages-js/ui/src/components/sidebar/SidebarGroupLabel.vue -->
                    <SidebarGroupLabel> More </SidebarGroupLabel>

                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem
                                v-for="navItem in secondaryNav"
                                :key="navItem.label"
                            >
                                <SidebarMenuButton
                                    type="button"
                                    :is-active="activeSection === navItem.label"
                                    :tooltip="navItem.label"
                                    @click="navigate(navItem.label)"
                                >
                                    <component
                                        :is="navItem.icon"
                                        class="size-4"
                                    />
                                    <span>{{ navItem.label }}</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <!-- Separator -->
            <SidebarSeparator />

            <!-- Account and storage -->
            <SidebarFooter class="gap-4 p-4">
                <!-- 2.8 GB of 15 GB used -->
                <Card class="gap-2 py-3">
                    <CardHeader class="grid-rows-none px-3">
                        <CardTitle class="text-xs"
                            ><Cloud class="size-4" />Your storage</CardTitle
                        >
                        <CardDescription>2.8 GB of 15 GB used</CardDescription>
                    </CardHeader>

                    <CardContent class="gap-2 px-3">
                        <!-- Storage used -->
                        <Progress :model-value="19" />
                    </CardContent>
                </Card>
                <div class="flex items-center gap-3 px-2">
                    <!-- Alex Carter -->
                    <Avatar class="size-8">
                        <AvatarImage
                            :src="photo('photo-1535713875002-d1d0cf377fde', 96)"
                            alt="Alex Carter"
                        />
                        <AvatarFallback>AC</AvatarFallback>
                    </Avatar>
                    <div class="min-w-0">
                        <p class="truncate text-sm font-medium">Alex Carter</p>
                        <p class="text-xs text-foreground-muted">
                            Personal space
                        </p>
                    </div>
                </div>
            </SidebarFooter>

            <!-- Collapse rail -->
            <SidebarRail />
        </Sidebar>

        <SidebarInset>
            <header
                class="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-8"
            >
                <SidebarTrigger />
                <div class="relative max-w-xl min-w-0 flex-1">
                    <Search
                        class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-foreground-muted"
                    />

                    <!-- Search photos, videos, places -->
                    <Input
                        id="library-search"
                        type="search"
                        v-model="searchQuery"
                        placeholder="Search photos, videos, places..."
                        class="pl-9"
                    />
                </div>

                <!-- Upload media -->
                <Button
                    type="button"
                    variant="primary"
                    size="default"
                    @click="openUpload"
                >
                    <Upload class="size-4" /><span class="hidden sm:inline"
                        >Upload media</span
                    ><span class="sm:hidden">Upload</span>
                </Button>

                <!-- Upload media -->
                <Input
                    id="upload-input"
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    class="hidden"
                    @change="uploadFiles"
                />
            </header>

            <!-- Library page -->
            <Page class="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-8">
                <!-- Collection section -->
                <PageSection>
                    <PageSectionHeading>
                        <!-- @source ../../../../../../shared/packages-js/ui/src/components/page/PageSectionHeadingTitle.vue -->
                        <PageSectionHeadingTitle>{{
                            sectionTitle
                        }}</PageSectionHeadingTitle>
                        <PageSectionHeadingActions>
                            <!-- Back to albums -->
                            <Button
                                v-if="currentAlbum"
                                type="button"
                                variant="ghost"
                                size="sm"
                                @click="backToAlbums"
                            >
                                <ArrowLeft class="size-4" />All albums
                            </Button>

                            <!-- New album -->
                            <Button
                                v-if="
                                    activeSection === 'Albums' && !currentAlbum
                                "
                                type="button"
                                variant="outline"
                                size="sm"
                                @click="openCreateAlbum"
                            >
                                <Plus class="size-4" />New album
                            </Button>

                            <!-- Media filters -->
                            <div
                                v-if="activeSection === 'Photos'"
                                class="flex gap-1"
                            >
                                <!-- Filter media -->
                                <Button
                                    v-for="filter in mediaFilters"
                                    :key="filter.value"
                                    type="button"
                                    :variant="
                                        mediaFilter === filter.value
                                            ? 'secondary'
                                            : 'ghost'
                                    "
                                    size="sm"
                                    @click="chooseFilter(filter.value)"
                                >
                                    {{ filter.label }}
                                </Button>
                            </div>
                        </PageSectionHeadingActions>
                    </PageSectionHeading>

                    <PageSectionContent>
                        <p class="text-sm text-foreground-muted">
                            {{ sectionSubtitle }}
                        </p>

                        <!-- A home for everything worth remembering. -->
                        <Card
                            v-if="activeSection === 'Photos' && !searchQuery"
                            class="overflow-hidden"
                        >
                            <CardHeader>
                                <CardTitle class="text-xl sm:text-2xl"
                                    >A home for everything worth
                                    remembering.</CardTitle
                                >
                                <CardDescription
                                    >The little things and the big adventures,
                                    together in one place.</CardDescription
                                >
                            </CardHeader>

                            <CardContent class="gap-4 lg:grid-cols-[1fr_40%]">
                                <!-- Your moments in focus -->
                                <Badge variant="secondary" class="w-fit">
                                    <Sparkles class="mr-1 size-3" />Your
                                    moments, in focus
                                </Badge>
                                <div
                                    class="flex flex-wrap gap-4 text-xs text-foreground-muted lg:col-start-1"
                                >
                                    <span class="flex items-center gap-1">
                                        <ImageIcon class="size-4" />
                                        <strong>{{ photoCount }}</strong> photos
                                    </span>
                                    <span class="flex items-center gap-1">
                                        <Video class="size-4" />
                                        <strong>{{ videoCount }}</strong> videos
                                    </span>
                                </div>
                                <img
                                    :src="
                                        photo(
                                            'photo-1470770841072-f978cf4d019e',
                                            1000,
                                        )
                                    "
                                    alt="Lake and mountains at golden hour"
                                    class="hidden h-36 w-full rounded-md object-cover lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block"
                                />
                            </CardContent>
                        </Card>

                        <template
                            v-if="activeSection === 'Albums' && !currentAlbum"
                        >
                            <!-- Albums -->
                            <Grid v-if="visibleAlbums.length" item-size="lg">
                                <GridItem
                                    v-for="album in visibleAlbums"
                                    :key="album.id"
                                    interactive
                                    class="overflow-hidden"
                                    @click="openAlbum(album.id)"
                                >
                                    <!-- Album cover -->
                                    <GridItemContent aspect="wide">
                                        <img
                                            :src="
                                                media.find(
                                                    (item) =>
                                                        item.id ===
                                                        album.itemIds[0],
                                                )?.src
                                            "
                                            :alt="album.name"
                                            class="size-full object-cover"
                                        />
                                    </GridItemContent>

                                    <!-- Album name -->
                                    <GridItemLabel
                                        :name="album.name"
                                        variant="below"
                                    />
                                </GridItem>
                            </Grid>

                            <!-- No albums found -->
                            <Empty
                                v-else
                                class="border border-dashed border-border"
                            >
                                <EmptyHeader>
                                    <EmptyMedia variant="icon">
                                        <FolderHeart
                                            class="size-6"
                                        /> </EmptyMedia
                                    ><EmptyTitle>No albums found</EmptyTitle
                                    ><EmptyDescription
                                        >Create an album to gather your favorite
                                        moments.</EmptyDescription
                                    >
                                </EmptyHeader>

                                <EmptyContent>
                                    <!-- New album -->
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        @click="openCreateAlbum"
                                    >
                                        <Plus class="size-4" />New album
                                    </Button>
                                </EmptyContent>
                            </Empty>
                        </template>
                        <template v-else>
                            <div
                                class="flex flex-wrap items-center justify-between gap-3"
                            >
                                <p class="text-sm text-foreground-muted">
                                    {{ visibleMedia.length }}
                                    {{
                                        visibleMedia.length === 1
                                            ? 'item'
                                            : 'items'
                                    }}<span v-if="searchQuery"
                                        >matching “{{ searchQuery }}”</span
                                    >
                                </p>
                                <div class="flex items-center gap-2">
                                    <!-- Sort media -->
                                    <DropdownMenu>
                                        <DropdownMenuTrigger as-child>
                                            <!-- Sort media -->
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                            >
                                                <SlidersHorizontal
                                                    class="size-4"
                                                />{{
                                                    sortOptions.find(
                                                        (option) =>
                                                            option.value ===
                                                            sortOrder,
                                                    )?.label
                                                }}
                                            </Button>
                                        </DropdownMenuTrigger>

                                        <DropdownMenuContent align="end">
                                            <!-- Sort order -->
                                            <DropdownMenuItem
                                                v-for="option in sortOptions"
                                                :key="option.value"
                                                @select="
                                                    chooseSort(option.value)
                                                "
                                            >
                                                <Check
                                                    v-if="
                                                        sortOrder ===
                                                        option.value
                                                    "
                                                    class="size-4"
                                                /><span
                                                    v-else
                                                    class="size-4"
                                                />{{ option.label }}
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>

                                    <!-- Comfortable grid -->
                                    <Button
                                        type="button"
                                        :variant="
                                            compactView
                                                ? 'outline'
                                                : 'secondary'
                                        "
                                        size="icon-sm"
                                        @click="showGrid"
                                    >
                                        <LayoutGrid class="size-4" />
                                    </Button>

                                    <!-- Compact grid -->
                                    <Button
                                        type="button"
                                        :variant="
                                            compactView
                                                ? 'secondary'
                                                : 'outline'
                                        "
                                        size="icon-sm"
                                        @click="showCompact"
                                    >
                                        <List class="size-4" />
                                    </Button>
                                </div>
                            </div>

                            <!-- Empty collection -->
                            <Empty
                                v-if="!visibleMedia.length"
                                class="min-h-80 border border-dashed border-border"
                            >
                                <EmptyHeader>
                                    <EmptyMedia variant="icon">
                                        <FolderHeart
                                            class="size-6"
                                        /> </EmptyMedia
                                    ><EmptyTitle>{{ emptyTitle }}</EmptyTitle
                                    ><EmptyDescription>
                                        {{ emptyDescription }}
                                    </EmptyDescription>
                                </EmptyHeader>

                                <EmptyContent
                                    v-if="
                                        !searchQuery &&
                                        activeSection === 'Photos'
                                    "
                                >
                                    <!-- Upload media -->
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        @click="openUpload"
                                    >
                                        <Upload class="size-4" />Upload media
                                    </Button>
                                </EmptyContent>
                            </Empty>
                            <div
                                v-for="group in groupedMedia"
                                :key="group.title || 'results'"
                                class="grid gap-4"
                            >
                                <h3
                                    v-if="group.title"
                                    class="text-sm font-semibold"
                                >
                                    {{ group.title }}
                                </h3>

                                <!-- Media gallery -->
                                <Grid :item-size="compactView ? 'sm' : 'md'">
                                    <GridItem
                                        v-for="item in group.items"
                                        :key="item.id"
                                        as="div"
                                        interactive
                                        :selected="
                                            selectedIds.includes(item.id)
                                        "
                                        class="group"
                                        role="button"
                                        tabindex="0"
                                        @click="openMedia(item)"
                                        @keydown.enter.self="openMedia(item)"
                                        @keydown.space.self.prevent="
                                            openMedia(item)
                                        "
                                    >
                                        <!-- Media thumbnail -->
                                        <GridItemContent
                                            :aspect="
                                                compactView ? 'square' : 'wide'
                                            "
                                        >
                                            <video
                                                v-if="
                                                    item.type === 'video' &&
                                                    item.src.startsWith('blob:')
                                                "
                                                :src="item.src"
                                                muted
                                                playsinline
                                                preload="metadata"
                                                class="size-full object-cover"
                                            />
                                            <img
                                                v-else
                                                :src="item.src"
                                                :alt="item.title"
                                                class="size-full object-cover"
                                                loading="lazy"
                                            />
                                        </GridItemContent>

                                        <!-- Media actions -->
                                        <GridItemOverlay
                                            visibility="always"
                                            class="pointer-events-none"
                                        >
                                            <!-- Select media -->
                                            <Button
                                                type="button"
                                                :variant="
                                                    selectedIds.includes(
                                                        item.id,
                                                    )
                                                        ? 'primary'
                                                        : 'secondary'
                                                "
                                                size="icon-xs"
                                                :class="[
                                                    'pointer-events-auto absolute top-2 left-2 group-focus-within:opacity-100 group-hover:opacity-100',
                                                    selectedIds.includes(
                                                        item.id,
                                                    )
                                                        ? 'opacity-100'
                                                        : 'opacity-0',
                                                ]"
                                                @click.stop="
                                                    toggleSelection(item.id)
                                                "
                                            >
                                                <Check class="size-3" />
                                            </Button>

                                            <!-- Video -->
                                            <Badge
                                                v-if="item.type === 'video'"
                                                variant="secondary"
                                                class="absolute bottom-2 left-2"
                                            >
                                                <Play
                                                    class="mr-1 size-3"
                                                />Video
                                            </Badge>

                                            <!-- Remove favorite -->
                                            <Button
                                                v-if="item.favorite"
                                                type="button"
                                                variant="secondary"
                                                size="icon-xs"
                                                class="pointer-events-auto absolute top-2 right-2"
                                                @click.stop="
                                                    toggleFavorite([item.id])
                                                "
                                            >
                                                <Heart
                                                    class="size-3 fill-current"
                                                />
                                            </Button>
                                        </GridItemOverlay>

                                        <!-- Media title -->
                                        <GridItemLabel
                                            :name="item.title"
                                            variant="below"
                                        />
                                    </GridItem>
                                </Grid>
                            </div>
                        </template>
                    </PageSectionContent>
                </PageSection>
            </Page>
        </SidebarInset>

        <!-- Selected media -->
        <Card
            v-if="selectedIds.length"
            class="fixed right-4 bottom-4 left-4 z-30 mx-auto w-fit max-w-[calc(100%-2rem)] overflow-x-auto p-2 sm:left-1/2 sm:-translate-x-1/2"
        >
            <CardHeader class="grid-rows-none px-2">
                <CardTitle class="text-xs"
                    >{{ selectedIds.length }} selected</CardTitle
                >
            </CardHeader>

            <CardContent class="flex w-max items-center gap-2 px-2">
                <!-- Favorite selected -->
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    @click="toggleFavorite(selectedIds)"
                >
                    <Heart class="size-4" /><span class="hidden sm:inline"
                        >Favorite</span
                    >
                </Button>

                <!-- Add selected to album -->
                <Button
                    v-if="activeSection !== 'Trash'"
                    type="button"
                    variant="ghost"
                    size="sm"
                    @click="openAlbumPicker"
                >
                    <Plus class="size-4" /><span class="hidden sm:inline"
                        >Add to album</span
                    >
                </Button>

                <!-- Unarchive selected -->
                <Button
                    v-if="activeSection === 'Archive'"
                    type="button"
                    variant="ghost"
                    size="sm"
                    @click="
                        updateMedia(
                            selectedIds,
                            { archived: false },
                            'Restored from archive',
                        )
                    "
                >
                    <Archive class="size-4" />Unarchive
                </Button>

                <!-- Restore selected -->
                <Button
                    v-else-if="activeSection === 'Trash'"
                    type="button"
                    variant="ghost"
                    size="sm"
                    @click="
                        updateMedia(
                            selectedIds,
                            { trashed: false },
                            'Restored from trash',
                        )
                    "
                >
                    <ArrowLeft class="size-4" />Restore
                </Button>

                <!-- Archive selected -->
                <Button
                    v-else
                    type="button"
                    variant="ghost"
                    size="sm"
                    @click="
                        updateMedia(
                            selectedIds,
                            { archived: true },
                            'Moved to archive',
                        )
                    "
                >
                    <Archive class="size-4" />Archive
                </Button>

                <!-- Delete selected -->
                <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    @click="deleteSelected"
                >
                    <Trash2 class="size-4" />Delete
                </Button>

                <!-- Clear selection -->
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    @click="clearSelection"
                >
                    <X class="size-4" />
                </Button>
            </CardContent>
        </Card>

        <div
            v-if="toastMessage"
            role="status"
            class="fixed right-4 bottom-4 z-[70] flex items-center gap-2 rounded-lg border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-popover"
        >
            <Check class="size-4 text-primary" />{{ toastMessage }}
        </div>
    </SidebarProvider>

    <div
        v-else
        class="dark flex min-h-svh items-center justify-center bg-background text-sm text-foreground-muted"
    >
        Loading library…
    </div>

    <!-- Media viewer -->
    <Dialog
        v-if="isClientReady"
        :open="activeMedia !== undefined"
        :dismissible="true"
        :processing="false"
        @update:open="if (!$event) closeViewer();"
    >
        <DialogContent
            v-if="activeMedia"
            :show-close-button="false"
            class="dark flex h-[92dvh] max-w-[96vw] flex-col gap-3 overflow-hidden bg-popover p-4 sm:max-w-[96vw]"
        >
            <DialogHeader>
                <DialogTitle class="min-w-0 flex-1 truncate text-base">{{
                    activeMedia.title
                }}</DialogTitle>
                <DialogDescription class="sr-only"
                    >{{ activeMedia.date }} ·
                    {{ activeMedia.location }}</DialogDescription
                >
            </DialogHeader>

            <div
                class="flex items-center justify-end gap-2 border-b border-border pb-3"
            >
                <!-- Favorite media -->
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    @click="toggleFavorite([activeMedia.id])"
                >
                    <Heart
                        :class="[
                            'size-4',
                            activeMedia.favorite ? 'fill-current' : '',
                        ]"
                    />
                </Button>

                <!-- Download media -->
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    @click="downloadMedia(activeMedia)"
                >
                    <ArrowDownToLine class="size-4" />
                </Button>

                <!-- Media details -->
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    @click="openDetails"
                >
                    <Info class="size-4" />
                </Button>

                <!-- Add media to album -->
                <Button
                    v-if="activeSection !== 'Trash'"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    @click="openAlbumPicker"
                >
                    <Plus class="size-4" />
                </Button>

                <!-- Close viewer -->
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    @click="closeViewer"
                >
                    <X class="size-4" />
                </Button>
            </div>

            <div
                class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-background/50"
            >
                <!-- Video playback -->
                <VideoPlayer
                    v-if="activeMedia.type === 'video' && activeMedia.videoSrc"
                    :key="activeMedia.id"
                    :player-id="`media-${activeMedia.id}`"
                    :poster="
                        activeMedia.src.startsWith('blob:')
                            ? undefined
                            : activeMedia.src
                    "
                    :sources="videoSources"
                    class="max-h-full max-w-full"
                />
                <img
                    v-else
                    :src="activeMedia.src"
                    :alt="activeMedia.title"
                    class="max-h-full max-w-full object-contain"
                />

                <!-- Previous item -->
                <Button
                    v-if="visibleMedia.length > 1"
                    type="button"
                    variant="secondary"
                    size="icon"
                    class="absolute top-1/2 left-2 -translate-y-1/2"
                    @click="moveViewer(-1)"
                >
                    <ChevronLeft class="size-5" />
                </Button>

                <!-- Next item -->
                <Button
                    v-if="visibleMedia.length > 1"
                    type="button"
                    variant="secondary"
                    size="icon"
                    class="absolute top-1/2 right-2 -translate-y-1/2"
                    @click="moveViewer(1)"
                >
                    <ChevronRight class="size-5" />
                </Button>
            </div>
            <div
                class="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-muted"
            >
                <span>
                    {{ activeMediaIndex + 1 }} of {{ visibleMedia.length }} ·
                    {{ activeMedia.location }} · {{ activeMedia.size }}
                </span>
                <div class="flex flex-wrap items-center gap-1">
                    <!-- Remove from album -->
                    <Button
                        v-if="currentAlbum"
                        type="button"
                        variant="ghost"
                        size="sm"
                        @click="removeFromAlbum(activeMedia.id)"
                    >
                        Remove from album
                    </Button>

                    <!-- Restore -->
                    <Button
                        v-if="activeSection === 'Trash'"
                        type="button"
                        variant="ghost"
                        size="sm"
                        @click="
                            updateMedia(
                                [activeMedia.id],
                                { trashed: false },
                                'Restored from trash',
                            )
                        "
                    >
                        Restore
                    </Button>

                    <!-- Unarchive -->
                    <Button
                        v-else-if="activeSection === 'Archive'"
                        type="button"
                        variant="ghost"
                        size="sm"
                        @click="
                            updateMedia(
                                [activeMedia.id],
                                { archived: false },
                                'Restored from archive',
                            )
                        "
                    >
                        Unarchive
                    </Button>

                    <!-- Archive -->
                    <Button
                        v-else
                        type="button"
                        variant="ghost"
                        size="sm"
                        @click="
                            updateMedia(
                                [activeMedia.id],
                                { archived: true },
                                'Moved to archive',
                            )
                        "
                    >
                        Archive
                    </Button>

                    <!-- Delete media -->
                    <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        @click="deleteActive"
                    >
                        {{
                            activeSection === 'Trash'
                                ? 'Delete permanently'
                                : 'Move to trash'
                        }}
                    </Button>
                </div>
            </div>
        </DialogContent>
    </Dialog>

    <!-- Media details -->
    <Sheet
        v-if="isClientReady"
        :open="detailsOpen"
        @update:open="detailsOpen = $event"
    >
        <SheetContent class="dark bg-popover text-popover-foreground">
            <SheetHeader
                ><SheetTitle>Media details</SheetTitle
                ><SheetDescription
                    >Information about this item.</SheetDescription
                ></SheetHeader
            >

            <div v-if="activeMedia" class="p-6">
                <dl class="grid gap-5 text-sm">
                    <div>
                        <dt class="text-foreground-muted">Name</dt>
                        <dd>{{ activeMedia.title }}</dd>
                    </div>
                    <div>
                        <dt class="text-foreground-muted">Date</dt>
                        <dd>{{ activeMedia.date }}</dd>
                    </div>
                    <div>
                        <dt class="text-foreground-muted">Location</dt>
                        <dd>{{ activeMedia.location }}</dd>
                    </div>
                    <div>
                        <dt class="text-foreground-muted">Type</dt>
                        <dd>
                            {{
                                activeMedia.type === 'photo' ? 'Photo' : 'Video'
                            }}
                        </dd>
                    </div>
                    <div>
                        <dt class="text-foreground-muted">File size</dt>
                        <dd>{{ activeMedia.size }}</dd>
                    </div>
                </dl>
            </div>
        </SheetContent>
    </Sheet>

    <!-- Create a new album -->
    <Dialog
        v-if="isClientReady"
        :open="albumDialogOpen"
        :dismissible="true"
        :processing="false"
        @update:open="albumDialogOpen = $event"
    >
        <DialogContent class="dark">
            <DialogHeader>
                <DialogTitle>Create a new album</DialogTitle
                ><DialogDescription
                    >Give your favorite moments a place of their
                    own.</DialogDescription
                >
            </DialogHeader>

            <div class="grid gap-4">
                <div class="grid gap-2">
                    <Label for="album-name">Album name</Label>

                    <!-- Album name -->
                    <Input
                        id="album-name"
                        type="text"
                        v-model="newAlbumName"
                        placeholder="Summer in the mountains"
                        @keydown.enter="createAlbum"
                    />
                </div>
                <div class="grid gap-2">
                    <Label for="album-description"
                        >Description (optional)</Label
                    >

                    <!-- Album description -->
                    <Input
                        id="album-description"
                        type="text"
                        v-model="newAlbumDescription"
                        placeholder="A little note about this collection"
                        @keydown.enter="createAlbum"
                    />
                </div>
            </div>

            <DialogFooter>
                <!-- Cancel -->
                <Button
                    type="button"
                    variant="outline"
                    size="default"
                    @click="closeCreateAlbum"
                >
                    Cancel
                </Button>

                <!-- Create album -->
                <Button
                    type="button"
                    variant="primary"
                    size="default"
                    :disabled="!newAlbumName.trim()"
                    @click="createAlbum"
                >
                    Create album
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Add to album -->
    <Dialog
        v-if="isClientReady"
        :open="addToAlbumDialogOpen"
        :dismissible="true"
        :processing="false"
        @update:open="addToAlbumDialogOpen = $event"
    >
        <DialogContent class="dark">
            <DialogHeader
                ><DialogTitle>Add to album</DialogTitle
                ><DialogDescription
                    >Choose where these moments belong.</DialogDescription
                ></DialogHeader
            >

            <div class="grid max-h-80 gap-2 overflow-y-auto">
                <!-- Choose album -->
                <Button
                    v-for="album in albums"
                    :key="album.id"
                    type="button"
                    variant="outline"
                    size="default"
                    class="h-auto justify-start p-3 text-left"
                    @click="addToAlbum(album.id)"
                >
                    <Images class="size-4" /><span class="flex flex-col">
                        <span> {{ album.name }} </span
                        ><span class="text-xs text-foreground-muted"
                            >{{ album.itemIds.length }} items</span
                        >
                    </span>
                </Button>
            </div>

            <DialogFooter>
                <!-- Create new album -->
                <Button
                    type="button"
                    variant="outline"
                    size="default"
                    @click="openCreateFromPicker"
                >
                    <Plus class="size-4" />Create new album
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
