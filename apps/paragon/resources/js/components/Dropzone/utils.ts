import {createContext} from 'reka-ui';
import type {Ref, ShallowRef} from 'vue';
import type {DropzoneEngine, DropzoneError, DropzoneState} from 'workspace-packages/ui-engines/dropzone';

export const [useDropzone, provideDropzoneContext] = createContext<{
  target: Ref<HTMLElement | null>;
  overlayTarget: Ref<HTMLElement | null>;
  engine: Readonly<ShallowRef<DropzoneEngine | null>>;
  state: Readonly<ShallowRef<DropzoneState>>;
  error: Readonly<ShallowRef<DropzoneError | null>>;
  multiple: Readonly<Ref<boolean>>;
  openFilePicker: () => void;
  openFolderPicker: () => void;
  reportError: (error: DropzoneError) => void;
}>('Dropzone');
