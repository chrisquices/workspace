<template>
    <div
        class="ambient-background fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden"
    >
        <!-- Left Sidebar -->

        <!-- Content -->
        <div class="min-h-0 min-w-0 flex-1 rounded-2xl p-2">
            <div class="relative h-full">
                <slot />
            </div>
        </div>

        <!-- Right Sidebar -->
    </div>
</template>
