// Barrel re-export — mirrors bits-ui's `<Button.Root>` shape. Also
// exposes `<Button.Icon>` (a plain icon-only hit target, unstyled
// variant — for chrome triggers like menu / close / toolbar buttons).
import Root from './Button.svelte';
import Icon from './IconButton.svelte';

export { Root, Icon };
