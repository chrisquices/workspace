<template>
    <div
        data-slot="context-menu-icon-row"
        role="group"
        aria-label="Common actions"
        class="flex items-center gap-2 [&>[role=menuitem]]:justify-center [&>[role=menuitem]>span]:sr-only [&>[data-slot=context-menu-sub-trigger]>svg:last-child]:hidden">
        <slot />
    </div>
</template>
