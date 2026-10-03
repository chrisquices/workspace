<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { Bell, LogIn, LogOut } from '@lucide/vue';
import { computed } from 'vue';
import { Button } from 'escore-packages/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from 'escore-packages/ui/dropdown-menu';
import { useCurrentUrl } from '@/composables/useCurrentUrl';
import { login, logout } from '@/routes';
import { index as calendar } from '@/routes/calendar';
import { index as dashboard } from '@/routes/dashboard';
import { index as portfolios } from '@/routes/portfolios';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const page = usePage();
const { isCurrentOrParentUrl, isCurrentUrl } = useCurrentUrl();

const isAuthenticated = computed(() => Boolean(page.props.auth.user));

const navigationItems = [
  { label: 'Dashboard', href: dashboard(), isAvailable: true },
  { label: 'Portfolios', href: portfolios(), isAvailable: true },
  { label: 'Calendar', href: calendar(), isAvailable: true },
  { label: 'Settings', href: '/settings', isAvailable: true }
];

const notifications = [
  {
    tone: 'bg-topbar-primary',
    title: 'JEPI, O & MAIN pay $84.51 on Wed Jul 15',
    detail: 'in 3 days'
  },
  {
    tone: 'bg-warning',
    title: 'PG goes ex-dividend Jul 18',
    detail: 'in 6 days'
  },
  {
    tone: 'bg-warning',
    title: 'MAIN goes ex-dividend Jul 22',
    detail: 'in 10 days'
  },
  {
    tone: 'bg-warning',
    title: 'JAAA goes ex-dividend Jul 29',
    detail: 'in 17 days'
  },
  {
    tone: 'bg-foreground',
    title: 'PG raised its dividend 5.2% — about +$8.80/yr to you',
    detail: 'Apr 14 · 69th straight year'
  },
  {
    tone: 'bg-foreground',
    title: 'JAAA paid you $80.14',
    detail: 'Jul 7 · received'
  }
];

function isNavigationItemActive(
  item: (typeof navigationItems)[number]
): boolean {
  if (item.label === 'Dashboard') {
    return isCurrentUrl('/') || isCurrentUrl('/dashboard');
  }

  if (item.label === 'Portfolios') {
    return isCurrentOrParentUrl(item.href);
  }

  return isCurrentUrl(item.href);
}
// endregion
</script>

<template>

  <!-- Topbar -->
  <header class="z-sticky shrink-0 border-b border-topbar-border bg-topbar shadow-surface text-topbar-foreground backdrop-blur-md">
    <div class="mx-auto flex h-topbar-height w-full max-w-9xl items-center justify-center gap-2 px-4 sm:gap-3">

      <!-- Brand -->
      <Link :href="dashboard()" class="flex flex-1 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-topbar-ring">
        <svg class="size-6 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
        </svg>
        <span class="hidden text-base font-semibold sm:inline tracking-wide">
                    Stelladend
                </span>
      </Link>

      <!-- Primary Navigation -->
      <nav class="flex w-max max-w-52 items-center gap-2 overflow-x-auto rounded-full md:max-w-none">
        <Button type="button" v-for="item in navigationItems" :key="item.label" as-child :variant="isNavigationItemActive(item) ? 'accent' : 'ghost'" size="sm"
                :class="['rounded-full', isNavigationItemActive(item) ? '' : 'opacity-70']"
        >
          <Link :href="item.href">
            {{ item.label }}
          </Link>
        </Button>
      </nav>

      <!-- Topbar Actions -->
      <div class="flex flex-1 items-center justify-end gap-2 sm:gap-2.5">

        <!-- Notifications Dropdown -->
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button type="button" variant="outline" size="icon" class="rounded-full text-foreground-muted">
              <Bell />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent class="w-72 rounded-lg border-topbar-border bg-popover p-2 shadow-popover sm:w-80">

            <!-- Notifications Header -->
            <div
              class="flex items-baseline justify-between gap-4 px-2 py-2"
            >
              <p class="text-sm leading-tight font-bold">
                Notifications
              </p>
              <p
                class="text-xs leading-tight text-foreground-subtle"
              >
                next 30 days
              </p>
            </div>

            <!-- Separator -->
            <DropdownMenuSeparator />

            <!-- Notification List -->
            <div
              v-for="notification in notifications"
              :key="notification.title"
              class="flex items-start gap-2.5 border-b border-border-faint px-2 py-2.5 last:border-b-0"
            >
                            <span
                              class="mt-1.5 size-2 shrink-0 rounded-full"
                              :class="notification.tone"
                              aria-hidden="true"
                            />
              <div class="min-w-0 flex-1">
                <p class="text-xs leading-snug font-medium">
                  {{ notification.title }}
                </p>
                <p
                  class="mt-0.5 text-xs leading-tight text-foreground-subtle"
                >
                  {{ notification.detail }}
                </p>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <!-- Authentication Action -->
        <Button type="button"
          v-if="isAuthenticated"
          as-child
          variant="outline"
          size="icon"
          class="rounded-full text-foreground-muted"
        >
          <Link
            :href="logout()"
            method="post"
            as="button"
            aria-label="Log out"
          >
            <LogOut />
          </Link>
        </Button>

        <!-- Log in -->
        <Button type="button"
          v-else
          as-child
          variant="outline"
          size="icon"
          class="rounded-full text-foreground-muted"
        >
          <Link :href="login()" aria-label="Log in">
            <LogIn />
          </Link>
        </Button>
      </div>
    </div>
  </header>
</template>
