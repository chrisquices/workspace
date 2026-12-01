import {toastFirstValidationError, useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {update} from '@/actions/App/Http/Controllers/FileController';
import type {RenameFileName, SpaceItem} from '@/types/space';

export function splitRenameFileName(item: Pick<SpaceItem, 'name'> & Partial<Pick<SpaceItem, 'type'>>): RenameFileName {
  if (item.type === 'folder' || !item.name.includes('.')) {
    return {name: item.name, suffix: ''};
  }

  const extensionStart = item.name.lastIndexOf('.');

  return {
    name: item.name.slice(0, extensionStart),
    suffix: item.name.slice(extensionStart),
  };
}

export function useRenameFileForm() {
  const renameFileForm = useInertiaHelperForm({
    config: {
      openable: false,
      minimumLoading: false,
    },
    form: {
      uid: '',
      name: '',

      handleSubmit(file: (Pick<SpaceItem, 'uid' | 'name'> & Partial<Pick<SpaceItem, 'type'>>) | null | undefined, name: string): void {
        if (this.processing) return;
        if (!file || name === splitRenameFileName(file).name) return;

        this.uid = file.uid;
        this.name = name;

        this.submit();
      },

      submit(): void {
        this.patch(update.url(this.uid), {
          invalidateCacheTags: ['space'],
          preserveScroll: true,
          preserveState: true,

          onError: function (errors) {
            toastFirstValidationError(errors);
          },
        });
      },
    },
  });

  return renameFileForm;
}
