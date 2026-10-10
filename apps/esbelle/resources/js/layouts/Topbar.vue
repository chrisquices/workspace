<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { LogIn, LogOut } from '@lucide/vue';
import { computed } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { SidebarTrigger } from 'workspace-packages/ui/sidebar';
import { login, logout } from '@/routes';
import { index as library } from '@/routes/library';
import type { Auth } from '@/types/auth';

const page = usePage<{ auth: Auth }>();

const isAuthenticated = computed(() => Boolean(page.props.auth.user));
const isLibraryActive = computed(() => {
  const pathname = page.url.split(/[?#]/)[0];

  return pathname === '/' || pathname === library.url();
});
</script>

<template>

  <!-- Topbar -->
  <header class="z-sticky shrink-0 border-b border-topbar-border bg-topbar shadow-surface text-topbar-foreground backdrop-blur-md">
    <div class="mx-auto flex h-topbar-height w-full max-w-9xl items-center justify-center gap-2 px-4 sm:gap-3">

      <!-- Sidebar Toggle -->
      <div class="flex flex-1 items-center">
        <SidebarTrigger />
      </div>

      <!-- Primary Navigation -->
      <nav class="flex w-max max-w-52 items-center gap-2 overflow-x-auto rounded-full md:max-w-none" aria-label="Primary navigation">
        <Button as-child :variant="isLibraryActive ? 'accent' : 'ghost'" size="sm" :class="['rounded-full', isLibraryActive ? '' : 'opacity-70']">
          <Link :href="library()" :aria-current="isLibraryActive ? 'page' : undefined">
            Library
          </Link>
        </Button>
      </nav>

      <!-- Topbar Actions -->
      <div class="flex flex-1 items-center justify-end gap-2 sm:gap-2.5">

        <!-- Log out -->
        <Button v-if="isAuthenticated" as-child variant="outline" size="icon" class="rounded-full text-foreground-muted">
          <Link :href="logout()" method="post" as="button" aria-label="Log out">
            <LogOut />
          </Link>
        </Button>

        <!-- Log in -->
        <Button v-else as-child variant="outline" size="icon" class="rounded-full text-foreground-muted">
          <Link :href="login()" aria-label="Log in">
            <LogIn />
          </Link>
        </Button>
      </div>
    </div>
  </header>
</template>
