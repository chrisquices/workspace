// Barrel re-export — `<Input.Root>` is the styled input; `<Input.Error>`
// is the pulsing red indicator (used internally by Input.Root, also
// shared with Field.Input — exported here so consumers can render a
// standalone error pip when needed).
import Root  from './Input.svelte';
import Error from './InputError.svelte';

export { Root, Error };
