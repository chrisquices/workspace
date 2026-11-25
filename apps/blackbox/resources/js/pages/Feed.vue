<script setup lang="ts">
import SiteSettingsPopover from '@components/SiteSettingsPopover.vue'
import {useSiteSettings} from '@composables/useSiteSettings'
import {computed, onMounted, onUnmounted, reactive, ref} from 'vue';
import {ArrowUpRight, Plus, RefreshCw, Rss, Square, Trash2, Users} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {Textarea} from 'workspace-packages/ui/textarea';
import {feedSites} from '@services/feed-service';
import {listFeedAccounts, listFeedItems} from '@repositories/feed-repository';

// region --- Display settings -----------------------------------------------------------------------------------------
const displaySettings = useSiteSettings('feed')
// endregion

// region --- Feed ----------------------------------------------------------------------------------------------------
const items = ref<any[]>([]);
const accounts = ref<any[]>([]);
const state = ref<any>({});
const loading = ref(true);
const error = ref('');
const working = ref(false);
let loadVersion = 0;
let refreshTimer: ReturnType<typeof setTimeout>;
const groups = computed(() => Object.entries(feedSites).map(([site, label]) => ({site, label, accounts: accounts.value.filter(account => account.site === site)})).filter(group => group.accounts.length));
const nextCheck = computed(() => state.value.nextRunAt ? new Date(state.value.nextRunAt).toLocaleString([], {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : 'Within 24 hours');

async function load() {
    const version = ++loadVersion;

    try {
        const [records, followed, stored] = await Promise.all([listFeedItems(), listFeedAccounts(), chrome.storage.local.get('blackbox:feed')]);

        if (version !== loadVersion) return;

        items.value.forEach(item => URL.revokeObjectURL(item.preview));
        items.value = records.map(item => ({...item, preview: URL.createObjectURL(item.thumbnail)}));
        accounts.value = followed;
        state.value = stored['blackbox:feed'] || {};
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : 'Could not load your feed.';
    } finally {
        loading.value = false;
    }
}

async function action(type: string, values = {}) {
    working.value = true;
    error.value = '';

    try {
        const response = await chrome.runtime.sendMessage({type: `feed:${type}`, ...values});

        if (!response?.ok) throw new Error(response?.error || 'Blackbox did not respond.');

        await load();

        return true;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : 'This action could not be completed.';

        return false;
    } finally {
        working.value = false;
    }
}

function changed(changes: Record<string, unknown>, area: string) {
    if (area !== 'local' || !changes['blackbox:feed']) return;

    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(load, 200);
}

// region --- Accounts ------------------------------------------------------------------------------------------------
const accountForm = reactive({open: false, urls: '', processing: false,
    async submit() {
        if (!this.urls.trim() || this.processing) return;

        this.processing = true;
        const urls = this.urls.split(/[\s,]+/).filter(Boolean);

        if (await action('add', {urls})) this.urls = '';

        this.processing = false;
    },
});

onMounted(() => {
    void load();
    chrome.storage.onChanged.addListener(changed);
});
onUnmounted(() => {
    loadVersion++;
    clearTimeout(refreshTimer);
    chrome.storage.onChanged.removeListener(changed);
    items.value.forEach(item => URL.revokeObjectURL(item.preview));
});
</script>

<template>
  <div data-slot="page" class="min-h-screen bg-background text-foreground">
    <div class="mx-auto max-w-7xl px-5 py-8 sm:px-10 sm:py-12">
      <!-- Feed Page -->
      <section data-slot="page-section" class="mb-4 flex min-w-0 flex-col gap-4 sm:mb-6 sm:gap-6">
        <header data-slot="page-section-heading" class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 data-slot="page-section-heading-title" class="flex h-header-height items-center gap-4 text-lg leading-tight font-bold tracking-tight sm:text-2xl">Feed</h1>
            <p class="mt-1 text-sm text-foreground-muted">Latest posts from the accounts you follow.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">

            <SiteSettingsPopover :rows="displaySettings"/>

            <!-- Clear Feed -->
            <Button variant="ghost" :disabled="working || !items.length" @click="action('clear')">
              <Trash2/>
              Clear Feed
            </Button>

            <!-- Check now -->
            <Button :variant="state.running ? 'destructive' : 'outline'" :disabled="working || !accounts.length" @click="action(state.running ? 'stop' : 'start')">
              <Square v-if="state.running"/>
              <RefreshCw v-else/>
              {{ state.running ? 'Stop' : 'Check now' }}
            </Button>

            <!-- Accounts -->
            <Button variant="primary" @click="accountForm.open = true">
              <Users/>
              Accounts <span v-if="accounts.length" class="opacity-60">{{ accounts.length }}</span>
            </Button>
          </div>
        </header>

        <div v-if="displaySettings.showCheckStatus.setting.value" class="flex flex-wrap items-center justify-between gap-2 border-y border-border py-3 text-xs text-foreground-muted">
          <p role="status" aria-live="polite" class="flex items-center gap-2">
            <RefreshCw v-if="state.running" class="size-3 animate-spin"/>
            {{ loading ? 'Loading your feed…' : state.status || 'Checks automatically every 24 hours' }}
          </p>
          <p>{{ items.length }} {{ items.length === 1 ? 'post' : 'posts' }} · Next check: {{ nextCheck }}</p>
        </div>

        <p v-if="error && !accountForm.open" role="alert" class="text-sm text-destructive">{{ error }}</p>

        <div data-slot="page-section-content" class="grid gap-6">
          <div v-if="!loading && !items.length" class="grid min-h-80 place-content-center justify-items-center gap-3 text-center">
            <Rss class="mb-2 size-8 text-foreground-muted"/>
            <h2 class="text-lg font-semibold">{{ accounts.length ? 'Your feed is ready for new posts' : 'Your accounts, one feed' }}</h2>
            <p class="max-w-sm text-sm leading-relaxed text-foreground-muted">
              {{ accounts.length ? 'Saved previews appear here as accounts are checked. Open any preview to see the original post.' : 'Add TikTok, Instagram, or Facebook account links. Blackbox quietly checks them once a day.' }}
            </p>

            <!-- Add accounts -->
            <Button v-if="!accounts.length" class="mt-2" @click="accountForm.open = true">
              <Plus/>
              Add accounts
            </Button>
          </div>
          <div v-else class="grid grid-cols-2 items-start gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            <a v-for="item in items" :key="item.id" :href="item.url" target="_blank" rel="noopener noreferrer" :aria-label="`Open ${item.creator}’s ${feedSites[item.site]} post${item.posted_at ? ` from ${item.posted_at}` : ''}`" class="group min-w-0 overflow-hidden rounded-lg border border-border bg-card outline-none transition-colors hover:border-foreground-muted focus-visible:ring-2 focus-visible:ring-ring">
              <div class="relative aspect-[3/4] overflow-hidden bg-muted">
                <img :src="item.preview" :alt="`Post by ${item.creator}`" loading="lazy" class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.025]">
                <span class="absolute bottom-2 right-2 rounded-full bg-black/60 p-1.5 text-white"><ArrowUpRight class="size-3.5"/></span>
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

    <!-- Accounts Dialog -->
    <Dialog v-model:open="accountForm.open">
      <DialogContent class="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Accounts</DialogTitle>
          <DialogDescription>Add account links from TikTok, Instagram, or Facebook. One link per line.</DialogDescription>
        </DialogHeader>
        <form class="grid gap-3" @submit.prevent="accountForm.submit()">
          <label for="feed-account-urls" class="text-sm font-medium">Account URLs</label>
          <Textarea id="feed-account-urls" v-model="accountForm.urls" rows="3" placeholder="https://www.tiktok.com/@rynkerbelle" :disabled="accountForm.processing"/>

          <!-- Add accounts -->
          <Button type="submit" class="justify-self-end" :loading="accountForm.processing" :disabled="!accountForm.urls.trim()">
            <Plus/>
            Add accounts
          </Button>
        </form>
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
        <p v-if="!accounts.length" class="py-5 text-center text-sm text-foreground-muted">No accounts added yet.</p>
        <div v-else class="grid max-h-80 gap-6 overflow-y-auto">
          <section v-for="group in groups" :key="group.site" class="grid gap-2">
            <h3 class="text-xs font-semibold text-foreground-muted">{{ group.accounts[0].domain }} · {{ group.accounts.length }}</h3>
            <div v-for="account in group.accounts" :key="account.id" class="flex min-w-0 items-center justify-between gap-3 rounded-md border border-border p-3">
              <div class="min-w-0">
                <a :href="account.url" target="_blank" rel="noopener noreferrer" class="block truncate text-sm font-medium hover:underline">{{ account.username }}</a>
                <p class="mt-1 text-xs text-foreground-muted">{{ account.status }}</p>
              </div>

              <!-- Remove account -->
              <Button variant="ghost" size="icon-sm" :aria-label="`Remove ${account.username} from ${group.label}`" :disabled="working" @click="action('delete', {id: account.id})"><Trash2/></Button>
            </div>
          </section>
        </div>
        <p class="text-xs leading-relaxed text-foreground-muted">Previews stay on this device. Clear Feed removes saved previews and post history; your account list stays.</p>
      </DialogContent>
    </Dialog>
  </div>
</template>
