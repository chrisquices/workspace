import type {LibraryItem, RenameFileName} from '@/types/library';

export function splitRenameFileName(item: LibraryItem): RenameFileName {
  if (item.type === 'folder' || !item.name.includes('.')) {
    return {name: item.name, suffix: ''};
  }

  const extensionStart = item.name.lastIndexOf('.');

  return {
    name: item.name.slice(0, extensionStart),
    suffix: item.name.slice(extensionStart),
  };
}
