import type {LibraryItem} from '@/types/library';

export function splitRenameFileName(item: LibraryItem): {name: string; suffix: string} {
  if (item.type === 'folder' || !item.extension) {
    return {name: item.name, suffix: ''};
  }

  const extensionStart = item.name.lastIndexOf('.');

  return {
    name: extensionStart > 0 ? item.name.slice(0, extensionStart) : item.name,
    suffix: `.${item.extension}`,
  };
}
