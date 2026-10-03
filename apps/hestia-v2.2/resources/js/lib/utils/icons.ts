import BookmarkIcon from '@lucide/svelte/icons/bookmark';
import ClapperboardIcon from '@lucide/svelte/icons/clapperboard';
import DownloadIcon from '@lucide/svelte/icons/download';
import FileIcon from '@lucide/svelte/icons/file';
import FolderIcon from '@lucide/svelte/icons/folder';
import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
import HouseIcon from '@lucide/svelte/icons/house';
import ImageIcon from '@lucide/svelte/icons/image';
import ImagePlusIcon from '@lucide/svelte/icons/image-plus';
import ImagesIcon from '@lucide/svelte/icons/images';
import KeyIcon from '@lucide/svelte/icons/key';
import MusicIcon from '@lucide/svelte/icons/music';
import NotebookIcon from '@lucide/svelte/icons/notebook';
import RssIcon from '@lucide/svelte/icons/rss';
import SearchIcon from '@lucide/svelte/icons/search';
import SettingsIcon from '@lucide/svelte/icons/settings';
import ShieldIcon from '@lucide/svelte/icons/shield';
import UsersIcon from '@lucide/svelte/icons/users';
import VideoIcon from '@lucide/svelte/icons/video';
import type { Component } from 'svelte';

const iconMap: Record<string, Component> = {
    Bookmark: BookmarkIcon,
    Clapperboard: ClapperboardIcon,
    Download: DownloadIcon,
    File: FileIcon,
    Folder: FolderIcon,
    HardDrive: HardDriveIcon,
    House: HouseIcon,
    Image: ImageIcon,
    ImagePlus: ImagePlusIcon,
    Images: ImagesIcon,
    Key: KeyIcon,
    Music: MusicIcon,
    Notebook: NotebookIcon,
    Rss: RssIcon,
    Search: SearchIcon,
    Settings: SettingsIcon,
    Shield: ShieldIcon,
    Users: UsersIcon,
    Video: VideoIcon,
};

export function resolveIcon(
    name: string,
    fallback: Component = FileIcon,
): Component {
    return iconMap[name] ?? fallback;
}
