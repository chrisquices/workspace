// Barrel re-export — mirrors shadcn-svelte convention so consumers can
// `import * as Avatar from '.../avatar'` and use `<Avatar.Root>` etc.
import Root from './Avatar.svelte';
import Image from './AvatarImage.svelte';
import Fallback from './AvatarFallback.svelte';

export { Root, Image, Fallback };
