<script setup lang="ts">
import SiteSettingsPopover from "@components/SiteSettingsPopover.vue";
import { useSiteSettings } from "@composables/useSiteSettings";
import { computed, onMounted, onUnmounted, reactive } from "vue";
import { ArrowUpRight, Plus, RefreshCw, Rss, Square, Trash2, Users } from "@lucide/vue";
import { Button } from "lib-strata/ui/primitives/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "lib-strata/ui/primitives/dialog";
import { Field, FieldContent, FieldLabel } from "lib-strata/ui/primitives/field";
import { Form } from "lib-strata/ui/primitives/form";
import type { FeedAccount, FeedItem, FeedStatus } from "@js/types/feed";
import { Textarea } from "lib-strata/ui/primitives/textarea";
import { feedSites } from "@services/feed-service";
import { listFeedAccounts, listFeedItems } from "@repositories/feed-repository";

// region --- Display settings -----------------------------------------------------------------------------------------
const displaySettings = reactive(useSiteSettings("feed"));

// endregion

// region --- Feed -----------------------------------------------------------------------------------------------------
const feed = reactive({
    items: [] as FeedItem[],
    accounts: [] as FeedAccount[],
    state: {} as FeedStatus,
    loading: true,
    error: "",
    working: false,
    loadVersion: 0,
    refreshTimer: undefined as ReturnType<typeof setTimeout> | undefined,

    async load() {
        const version = ++feed.loadVersion;

        try {
            const [records, followed, stored] = await Promise.all([listFeedItems(), listFeedAccounts(), chrome.storage.local.get("blackbox:feed")]);

            if (version !== feed.loadVersion) return;

            feed.items.forEach(function (item) { return (URL.revokeObjectURL(item.preview)); });

            feed.items = records.map(function (item) {
                return Object.assign({}, item, {
                    preview: URL.createObjectURL(item.thumbnail),
                });
            });
            feed.accounts = followed;
            feed.state = stored["blackbox:feed"] || {};
        } catch (failure) {
            feed.error = failure instanceof Error ? failure.message : "Could not load your feed.";
        } finally {
            feed.loading = false;
        }
    },

    async action(type: string, values = {}) {
        feed.working = true;
        feed.error = "";
        try {
            const response = await chrome.runtime.sendMessage(Object.assign({
                type: `feed:${type}`,
            }, values));

            if (!response?.ok) {
                throw new Error(response?.error || "Blackbox did not respond.");
            }

            await feed.load();

            return true;
        } catch (failure) {
            feed.error = failure instanceof Error ? failure.message : "This action could not be completed.";
            return false;
        } finally {
            feed.working = false;
        }
    },

    changed(changes: Record<string, unknown>, area: string) {
        if (area !== "local" || !changes["blackbox:feed"]) {
            return;
        }

        clearTimeout(feed.refreshTimer);

        feed.refreshTimer = setTimeout(feed.load, 200);
    },
});

const groups = computed(() => Object
    .entries(feedSites)
    .map(function ([site, label]) {
        return (({
            site: site,
            label: label,
            accounts: feed.accounts.filter(function (account) { return (account.site === site); }),
        }));
    })
    .filter(function (group) { return (group.accounts.length); }),
);
const nextCheck = computed(() => feed.state.nextRunAt
    ? new Date(feed.state.nextRunAt).toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
        })
    : "Within 24 hours");

onMounted(function () {
    void feed.load();

    chrome.storage.onChanged.addListener(feed.changed);
});
onUnmounted(function () {
    feed.loadVersion++;

    clearTimeout(feed.refreshTimer);
    chrome.storage.onChanged.removeListener(feed.changed);
    feed.items.forEach(function (item) { return (URL.revokeObjectURL(item.preview)); });
});

// endregion

// region --- Accounts -------------------------------------------------------------------------------------------------
const accountForm = reactive({
    open: false,
    urls: "",
    processing: false,

    show() {
        accountForm.open = true;
    },

    async submit() {
        if (!this.urls.trim() || this.processing) return;

        this.processing = true;
        const urls = this.urls
            .split(/[\s,]+/)
            .filter(Boolean);

        if (await feed.action("add", {
            urls: urls,
        })) {
            this.urls = "";
        }

        this.processing = false;
    },
});
// endregion

</script>

<template>
    <div class="min-h-screen bg-background text-foreground" data-slot="page">
        <div class="mx-auto max-w-7xl px-5 py-8 sm:px-10 sm:py-12">

            <!-- Feed Page -->
            <section class="mb-4 flex min-w-0 flex-col gap-4 sm:mb-6 sm:gap-6" data-slot="page-section">
                <header class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" data-slot="page-section-heading">
                    <div>
                        <h1 class="flex h-header-height items-center gap-4 text-lg leading-tight font-bold tracking-tight sm:text-2xl" data-slot="page-section-heading-title">Feed</h1>
                        <p class="mt-1 text-sm text-foreground-muted">Latest posts from the accounts you follow.</p>
                    </div>

                    <div class="flex flex-wrap items-center gap-2">
                        <SiteSettingsPopover
                            ref="siteSettingsPopover"
                            key="site-settings-popover"
                            :rows="displaySettings" />

                        <!-- Clear Feed -->
                        <Button type="button" variant="ghost" size="default" :disabled="feed.working || !feed.items.length" @click.passive="feed.action('clear')">
                            <Trash2 />
                            <span>Clear Feed</span>
                        </Button>

                        <!-- Check Now -->
                        <Button type="button" :variant="feed.state.running ? 'destructive' : 'outline'" size="default" :disabled="feed.working || !feed.accounts.length" :aria-label="feed.state.running ? 'Stop' : 'Check now'" @click.passive="feed.action(feed.state.running ? 'stop' : 'start')">
                            <Square v-if="feed.state.running" />
                            <RefreshCw v-else />
                            <span class="sr-only">Check Now</span>
                            <span>{{ feed.state.running ? 'Stop' : 'Check now' }}</span>
                        </Button>

                        <!-- Accounts -->
                        <Button type="button" variant="primary" size="default" @click.passive="accountForm.show">
                            <Users />
                            <span class="sr-only">Accounts</span>
                            <span>
                                <span aria-hidden="true">Accounts</span>
                                <span v-if="feed.accounts.length" class="ml-1.5 opacity-60">{{ feed.accounts.length }}</span>
                            </span>
                        </Button>
                    </div>
                </header>

                <div v-if="displaySettings.showCheckStatus.setting.value" class="flex flex-wrap items-center justify-between gap-2 border-y border-border py-3 text-xs text-foreground-muted">
                    <p class="flex items-center gap-2" role="status" aria-live="polite">
                        <RefreshCw v-if="feed.state.running" class="size-3 animate-spin" />
                        {{ feed.loading ? 'Loading your feed…' : feed.state.status || 'Checks automatically every 24 hours' }}
                    </p>

                    <p>{{ feed.items.length }} {{ feed.items.length === 1 ? 'post' : 'posts' }} · Next check: {{ nextCheck }}</p>
                </div>

                <p v-if="feed.error && !accountForm.open" class="text-sm text-destructive" role="alert">{{ feed.error }}</p>
                <div class="grid gap-6" data-slot="page-section-content">
                    <div v-if="!feed.loading && !feed.items.length" class="grid min-h-80 place-content-center justify-items-center gap-3 text-center">
                        <Rss class="mb-2 size-8 text-foreground-muted" />
                        <h2 class="text-lg font-semibold">{{ feed.accounts.length ? 'Your feed is ready for new posts' : 'Your accounts, one feed' }}</h2>
                        <p class="max-w-sm text-sm leading-relaxed text-foreground-muted">
                            {{ feed.accounts.length ? 'Saved previews appear here as accounts are checked. Open any preview to see the original post.' : 'Add TikTok, Instagram, or Facebook account links. Blackbox quietly checks them once a day.' }}
                        </p>

                        <!-- Add Accounts -->
                        <Button v-if="!feed.accounts.length" type="button" variant="primary" size="default" class="mt-2" @click.passive="accountForm.show">
                            <Plus />
                            <span>Add Accounts</span>
                        </Button>
                    </div>

                    <div v-else class="grid grid-cols-2 items-start gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                        <a v-for="item in feed.items" :key="item.id" :href="item.url" target="_blank" rel="noopener noreferrer" class="group min-w-0 overflow-hidden rounded-lg border border-border bg-surface outline-none transition-colors hover:border-foreground-muted focus-visible:ring-2 focus-visible:ring-ring" :aria-label="`Open ${item.creator}’s ${feedSites[item.site]} post${item.posted_at ? ` from ${item.posted_at}` : ''}`">
                            <div class="relative aspect-[3/4] overflow-hidden bg-surface-muted">
                                <img :src="item.preview" :alt="`Post by ${item.creator}`" class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.025]" loading="lazy">
                                <ArrowUpRight class="absolute bottom-2 right-2 box-content size-3.5 rounded-full bg-black/60 p-1.5 text-white" />
                            </div>

                            <div v-if="displaySettings.showPostDetails.setting.value" class="space-y-1 p-3">
                                <p class="truncate text-sm font-semibold">{{ item.creator }}</p>
                                <div class="flex flex-wrap justify-between gap-1 text-[11px] text-foreground-muted">
                                    <span>{{ feedSites[item.site] }}</span>
                                    <time v-if="item.posted_at" :datetime="item.posted_at">{{ item.posted_at }}</time>
                                    <span v-else>Date unavailable</span>
                                </div>
                            </div>
                        </a>
                    </div>
                </div>
            </section>
        </div>
    </div>

    <!-- Accounts Dialog -->
    <Dialog
        v-model:open="accountForm.open">
        <DialogContent class="sm:max-w-xl">
            <DialogHeader>
                <DialogTitle>Accounts</DialogTitle>
                <DialogDescription>Add account links from TikTok, Instagram, or Facebook. One link per line.</DialogDescription>
            </DialogHeader>

            <Form id="feed-account" class="grid gap-3" @submit.prevent="accountForm.submit()">

                <!-- Account URLs -->
                <Field orientation="vertical" :data-invalid="Boolean(feed.error)">
                    <FieldContent>
                        <FieldLabel for="feed-account-urls" class="text-sm font-medium">Account URLs</FieldLabel>

                        <!-- Account URLs -->
                        <Textarea id="feed-account-urls" rows="3" v-model="accountForm.urls" placeholder="https://www.tiktok.com/@rynkerbelle" :disabled="accountForm.processing" />
                    </FieldContent>
                </Field>

                <!-- Add Accounts -->
                <Button type="submit" variant="primary" size="default" class="justify-self-end" :loading="accountForm.processing" :disabled="!accountForm.urls.trim()">
                    <Plus />
                    <span>Add Accounts</span>
                </Button>
            </Form>

            <div v-if="feed.error" class="text-sm text-destructive" role="alert">{{ feed.error }}</div>
            <div v-if="!feed.accounts.length" class="py-5 text-center text-sm text-foreground-muted">No accounts added yet.</div>
            <div v-else class="grid max-h-80 gap-6 overflow-y-auto">
                <section v-for="group in groups" :key="group.site" class="grid gap-2">
                    <h3 class="text-xs font-semibold text-foreground-muted">{{ group.accounts[0].domain }} · {{ group.accounts.length }}</h3>
                    <div v-for="account in group.accounts" :key="account.id" class="flex min-w-0 items-center justify-between gap-3 rounded-md border border-border p-3">
                        <div class="min-w-0">
                            <a :href="account.url" target="_blank" rel="noopener noreferrer" class="block truncate text-sm font-medium hover:underline">{{ account.username }}</a>
                            <div class="mt-1 text-xs text-foreground-muted">{{ account.status }}</div>
                        </div>

                        <!-- Remove Account -->
                        <Button type="button" variant="ghost" size="icon-sm" :disabled="feed.working" :aria-label="`Remove ${account.username} from ${group.label}`" @click.passive="feed.action('delete', {id: account.id})">
                            <Trash2 />
                            <span class="sr-only">Remove Account</span>
                        </Button>
                    </div>
                </section>
            </div>

            <div class="text-xs leading-relaxed text-foreground-muted">Previews stay on this device. Clear Feed removes saved previews and post history; your account list stays.</div>
        </DialogContent>
    </Dialog>
</template>

<style></style>
