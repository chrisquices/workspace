
<script>
  // PORT: replace this whole file with a thin wrapper around `Avatar.Root` from `bits-ui`.
  import { setContext } from 'svelte';

  let {
    size = undefined,    // 'xs' | 'sm' | 'md' | 'lg' | 'xl' — fixed scale; omit to size via `class`
    class: className = '',
    children,
    ...rest
  } = $props();

  // Shared image-load status — read by Image (writes) and Fallback (reads).
  // Matches the bits-ui semantics: 'idle' | 'loading' | 'loaded' | 'error'.
  let status = $state('idle');

  setContext('blackbox-avatar', {
    get status() { return status; },
    set: (v) => { status = v; },
  });

  // Fixed avatar scale. `size` is the primary API; `class` overrides
  // (e.g. ring/border tweaks) compose on top. Sizes are tokens defined
  // in app.css → registered as Tailwind utilities (size-avatar-*).
  const sizeClass = {
    xs: 'size-avatar-xs',
    sm: 'size-avatar-sm',
    md: 'size-avatar-md',
    lg: 'size-avatar-lg',
    xl: 'size-avatar-xl',
  };

  const resolvedSize = $derived(size ? sizeClass[size] : '');
</script>

<span
  data-blackbox-avatar
  class={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface border border-border align-middle select-none ${resolvedSize} ${className}`}
  {...rest}
>
  {@render children?.()}
</span>
