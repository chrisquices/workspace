<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {RouterLink} from 'vue-router';
import {Button} from 'workspace-packages/ui/button';
import {Input} from 'workspace-packages/ui/input';
import {Label} from 'workspace-packages/ui/label';
import {NativeSelect, NativeSelectOption} from 'workspace-packages/ui/native-select';
import {Switch} from 'workspace-packages/ui/switch';
import {Textarea} from 'workspace-packages/ui/textarea';
import {createSearch} from 'workspace-packages/ui-engines/search';
import type {SearchEngine, SearchFilter, SearchItem, SearchMatchMode, SearchResult, SearchState} from 'workspace-packages/ui-engines/search';
import {router} from '@/router';

type CatalogEntry = {
    name: string;
    description: string;
    path: string | null;
    kind: 'component' | 'engine' | 'note';
    tags: string[];
};

type HighlightPart = {text: string; matched: boolean};

const searchInput = ref<InstanceType<typeof Input> | null>(null);
const searchElement = computed<HTMLInputElement | null>(() => {
    const element = searchInput.value?.$el;

    return element instanceof HTMLInputElement ? element : null;
});
const engine = shallowRef<SearchEngine<CatalogEntry> | null>(null);
const state = shallowRef<SearchState<CatalogEntry> | null>(null);
const errors = ref<string[]>([]);
const grouped = ref(true);
const noteName = ref('');
const noteDescription = ref('');
const invalidations = new Set<() => void>();
let nextNoteId = 0;
const notes = shallowRef<SearchItem<CatalogEntry>[]>([
    createItem('cafe', {name: 'Café guide', description: 'A live note about coffee, pastries, and meeting places.', path: null, kind: 'note', tags: ['demo', 'notes']}),
    createItem('resume', {name: 'Résumé checklist', description: 'A live note about work history, skills, and references.', path: null, kind: 'note', tags: ['demo', 'notes']}),
]);
const componentItems = createCatalogItems('component');
const engineItems = createCatalogItems('engine');
const matchModes: Array<{value: SearchMatchMode; label: string}> = [
    {value: 'fuzzy', label: 'Fuzzy'},
    {value: 'prefix', label: 'Prefix'},
    {value: 'substring', label: 'Substring'},
];
const numericSettings = [
    {key: 'minQueryLength', label: 'Minimum query length', min: 0, max: Number.MAX_SAFE_INTEGER},
    {key: 'debounceMs', label: 'Debounce (ms)', min: 0, max: 2147483647},
    {key: 'batchSize', label: 'Results per source', min: 1, max: Number.MAX_SAFE_INTEGER},
] as const;
const flags = [
    {key: 'caseSensitiveEnabled', label: 'Case sensitive'},
    {key: 'diacriticSensitiveEnabled', label: 'Diacritic sensitive'},
] as const;
const kinds = [
    {value: 'component', label: 'Components'},
    {value: 'engine', label: 'Engines'},
    {value: 'note', label: 'Notes'},
] as const;
const tags = computed(() => {
    const values = new Set([...componentItems, ...engineItems, ...notes.value].flatMap(function (item) {
        return item.data.tags;
    }));
    const active = state.value?.filters.find(function (filter) {
        return filter.field === 'tags' && filter.operator === 'includes';
    });

    if (active?.operator === 'includes') {
        active.values.forEach(function (value) {
values.add(value);
});
    }

    return [...values].sort();
});
const selectedKind = computed(() => state.value?.filters.find(function (filter) {
    return filter.field === 'kind' && filter.operator === 'equals';
}));
const selectedTag = computed(() => state.value?.filters.find(function (filter) {
    return filter.field === 'tags' && filter.operator === 'includes';
}));
const minimumNameLength = computed(() => state.value?.filters.find(function (filter) {
    return filter.field === 'nameLength' && filter.operator === 'range' && filter.type === 'number';
}));
const groups = computed(() => grouped.value ? state.value?.groups ?? [] : [
    {sourceId: 'all', sourceLabel: 'All results', results: state.value?.results ?? []},
]);

onMounted(function () {
    if (!searchElement.value) return;

    engine.value = createSearch<CatalogEntry>({
        element: searchElement.value,
        config: {
            sources: [
                {id: 'components', label: 'Components', weight: 1, type: 'static', items: componentItems},
                {id: 'engines', label: 'Engines', weight: 1, type: 'static', items: engineItems},
                {
                    id: 'notes',
                    label: 'Live notes',
                    weight: 1,
                    type: 'live',
                    collectItems() {
                        return notes.value;
                    },
                    subscribe(invalidate) {
                        invalidations.add(invalidate);

                        return function unsubscribe() {
                            invalidations.delete(invalidate);
                        };
                    },
                },
            ],
            fields: [
                {name: 'name', weight: 3},
                {name: 'description', weight: 1},
                {name: 'tags', weight: 1},
            ],
            query: '',
            filters: [],
            matchMode: 'fuzzy',
            caseSensitiveEnabled: false,
            diacriticSensitiveEnabled: false,
            minQueryLength: 0,
            debounceMs: 150,
            batchSize: 5,
            onChange(next) {
                state.value = next;
            },
            onError(failure) {
                reportFailure(`${failure.id}: ${failure.message}`);
            },
        },
    });
});

onBeforeUnmount(function () {
    engine.value?.destroy();
    engine.value = null;
});

function createItem(id: string, entry: CatalogEntry): SearchItem<CatalogEntry> {
    return {
        id: id,
        fields: {name: entry.name, description: entry.description, tags: entry.tags.join(' ')},
        attributes: {kind: entry.kind, tags: entry.tags, nameLength: [...entry.name].length},
        data: entry,
    };
}

function createCatalogItems(kind: 'component' | 'engine'): SearchItem<CatalogEntry>[] {
    const prefix = kind === 'component' ? '/components/' : '/engines/';

    return router.getRoutes().filter(function (route) {
        return route.path.startsWith(prefix);
    }).map(function (route) {
        const title = typeof route.meta.title === 'string' ? route.meta.title.split(' — ')[0] : route.path.slice(prefix.length);
        const name = title.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');

        return createItem(route.path, {
            name: name,
            description: `Explore the ${name.toLowerCase()} ${kind} in the Strata playground.`,
            path: route.path,
            kind: kind,
            tags: [kind, kind === 'component' ? 'ui' : 'interaction'],
        });
    });
}

function reportFailure(failure: unknown) {
    const description = failure instanceof Error ? failure.message : String(failure);
    errors.value = [...errors.value, description].slice(-5);
}

function setSetting(key: typeof numericSettings[number]['key'], event: Event) {
    if (!engine.value) return;

    try {
        engine.value.config[key] = Number((event.target as HTMLInputElement).value);
    } catch (failure) {
        reportFailure(failure);
    }
}

function setFilter(field: 'kind' | 'tags' | 'nameLength', value: string) {
    if (!engine.value) return;
    const filters: SearchFilter[] = engine.value.config.filters.filter(function (filter) {
        return filter.field !== field;
    });

    if (field === 'kind' && value !== 'all') {
        filters.push({field: field, operator: 'equals', value: value});
    }

    if (field === 'tags' && value !== 'all') {
        filters.push({field: field, operator: 'includes', values: [value], mode: 'any'});
    }

    if (field === 'nameLength' && value !== '' && Number(value) > 0) {
        filters.push({field: field, operator: 'range', type: 'number', min: Number(value)});
    }

    try {
        engine.value.config.filters = filters;
    } catch (failure) {
        reportFailure(failure);
    }
}

function getHighlightParts(result: SearchResult<CatalogEntry>, field: string): HighlightPart[] {
    const text = result.item.fields[field] ?? '';
    const ranges = result.matches.find(function (match) {
        return match.field === field;
    })?.ranges ?? [];
    const parts: HighlightPart[] = [];
    let position = 0;

    for (const [start, end] of ranges) {
        if (start > position) {
            parts.push({text: text.slice(position, start), matched: false});
        }

        parts.push({text: text.slice(start, end), matched: true});
        position = end;
    }

    if (position < text.length) {
        parts.push({text: text.slice(position), matched: false});
    }

    return parts;
}

function addNote() {
    const name = noteName.value.trim();
    if (!name) return;
    const item = createItem(`custom-${++nextNoteId}`, {name: name, description: noteDescription.value, path: null, kind: 'note', tags: ['notes', 'custom']});
    notes.value = [...notes.value, item];
    noteName.value = '';
    noteDescription.value = '';

    for (const invalidate of invalidations) invalidate();
}

function removeNote(id: string) {
    notes.value = notes.value.filter(function (note) {
        return note.id !== id;
    });

    for (const invalidate of invalidations) invalidate();
}
</script>

<template>
    <div class="space-y-6">
        <header class="space-y-2">
            <h1 class="text-2xl font-semibold tracking-tight">Search playground</h1>
            <p class="text-sm text-foreground-muted">Search Strata’s components, engines, and editable notes. Try a component name, “cafe”, or “résumé”.</p>
        </header>

        <section class="space-y-3 rounded-lg border border-border bg-card p-4">
            <Label for="search-query">Search</Label>

            <!-- Search query -->
            <Input
                id="search-query"
                ref="searchInput"
                type="search"
                :model-value="state?.query ?? ''"
                placeholder="Search components, engines, and notes…"
                autocomplete="off" />
            <div class="flex flex-wrap items-center gap-2">

                <!-- Clear query -->
                <Button type="button" variant="outline" size="sm" :disabled="!engine || !state?.query" @click="engine?.clearQuery()">
                    Clear query
                </Button>

                <!-- Refresh results -->
                <Button type="button" variant="outline" size="sm" :disabled="!engine || state?.searching || state?.indexing" @click="engine?.collectResults()">
                    Refresh results
                </Button>

                <p v-if="state" role="status" class="text-xs text-foreground-muted">{{ state.indexing ? 'Indexing' : state.waiting ? 'Waiting' : state.loadingMore ? 'Loading more' : state.status }} · {{ state.resultCount }} loaded<span v-if="state.totalCount !== null"> of {{ state.totalCount }}</span></p>
            </div>
        </section>

        <div v-if="engine && state" class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div class="min-w-0 space-y-4">
                <div class="flex items-center justify-between gap-3">
                    <h2 class="text-sm font-semibold">Results</h2>
                    <div class="flex items-center gap-2">
                        <Label for="search-grouped">Group by source</Label>

                        <!-- Group by source -->
                        <Switch id="search-grouped" v-model="grouped" />
                    </div>
                </div>
                <div v-if="errors.length" role="alert" class="space-y-2 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
                    <p v-for="(error, index) in errors" :key="index">{{ error }}</p>

                    <!-- Dismiss errors -->
                    <Button type="button" variant="outline" size="sm" @click="errors.splice(0)">
                        Dismiss errors
                    </Button>
                </div>
                <p v-if="state.isEmpty" class="text-sm text-foreground-muted">No results match this query and these filters.</p>
                <p v-else-if="state.status === 'idle'" class="text-sm text-foreground-muted">Enter a query that meets the minimum query length.</p>
                <section v-for="group in groups" :key="group.sourceId" class="space-y-3">
                    <h3 v-if="grouped" class="text-sm font-medium">{{ group.sourceLabel }} <span class="text-foreground-muted">({{ group.results.length }})</span></h3>
                    <article v-for="result in group.results" :key="`${result.sourceId}:${result.item.id}`" class="space-y-2 rounded-lg border border-border bg-card p-4">
                        <div class="flex items-start justify-between gap-3">
                            <RouterLink v-if="result.item.data.path" :to="result.item.data.path" class="font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                                <template v-for="(part, index) in getHighlightParts(result, 'name')" :key="index"><mark v-if="part.matched" class="rounded-sm bg-warning/20 text-inherit">{{ part.text }}</mark><span v-else>{{ part.text }}</span></template>
                            </RouterLink>
                            <p v-else class="font-medium"><template v-for="(part, index) in getHighlightParts(result, 'name')" :key="index"><mark v-if="part.matched" class="rounded-sm bg-warning/20 text-inherit">{{ part.text }}</mark><span v-else>{{ part.text }}</span></template></p>
                            <span class="shrink-0 font-mono text-xs text-foreground-muted">{{ Math.round(result.score * 100) }}%</span>
                        </div>
                        <p class="text-sm text-foreground-muted"><template v-for="(part, index) in getHighlightParts(result, 'description')" :key="index"><mark v-if="part.matched" class="rounded-sm bg-warning/20 text-inherit">{{ part.text }}</mark><span v-else>{{ part.text }}</span></template></p>
                        <p class="text-xs text-foreground-muted">{{ result.sourceId }} · <template v-for="(part, index) in getHighlightParts(result, 'tags')" :key="index"><mark v-if="part.matched" class="rounded-sm bg-warning/20 text-inherit">{{ part.text }}</mark><span v-else>{{ part.text }}</span></template></p>
                    </article>
                </section>

                <!-- Load more -->
                <Button type="button" variant="outline" size="sm" :disabled="!state.hasMore || state.waiting || state.indexing || state.searching || state.loadingMore" :loading="state.loadingMore" @click="engine?.loadMore()">
                    Load more
                </Button>
            </div>

            <aside class="space-y-4">
                <section class="space-y-4 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">Matching</h2>
                    <div class="space-y-2">
                        <Label for="search-match-mode">Match mode</Label>

                        <!-- Match mode -->
                        <NativeSelect id="search-match-mode" :model-value="engine.config.matchMode" class="w-full" @update:model-value="engine && typeof $event === 'string' && (engine.config.matchMode = $event as SearchMatchMode)">
                            <NativeSelectOption v-for="mode in matchModes" :key="mode.value" :value="mode.value">{{ mode.label }}</NativeSelectOption>
                        </NativeSelect>
                    </div>
                    <div v-for="flag in flags" :key="flag.key" class="flex items-center justify-between gap-3">
                        <Label :for="`search-${flag.key}`">{{ flag.label }}</Label>

                        <!-- Matching option -->
                        <Switch :id="`search-${flag.key}`" :model-value="engine.config[flag.key]" @update:model-value="engine && (engine.config[flag.key] = $event)" />
                    </div>
                    <div v-for="setting in numericSettings" :key="setting.key" class="space-y-2">
                        <Label :for="`search-${setting.key}`">{{ setting.label }}</Label>

                        <!-- Search setting -->
                        <Input
                            :id="`search-${setting.key}`"
                            type="number"
                            :model-value="engine.config[setting.key]"
                            :min="setting.min"
                            :max="setting.max"
                            :step="1"
                            @change="setSetting(setting.key, $event)" />
                    </div>
                </section>

                <section class="space-y-4 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">Filters</h2>
                    <div class="space-y-2">
                        <Label for="search-kind">Kind</Label>

                        <!-- Result kind -->
                        <NativeSelect id="search-kind" :model-value="selectedKind?.operator === 'equals' ? String(selectedKind.value) : 'all'" class="w-full" @update:model-value="typeof $event === 'string' && setFilter('kind', $event)">
                            <NativeSelectOption value="all">All kinds</NativeSelectOption>
                            <NativeSelectOption v-for="kind in kinds" :key="kind.value" :value="kind.value">{{ kind.label }}</NativeSelectOption>
                        </NativeSelect>
                    </div>
                    <div class="space-y-2">
                        <Label for="search-tag">Tag</Label>

                        <!-- Result tag -->
                        <NativeSelect id="search-tag" :model-value="selectedTag?.operator === 'includes' ? selectedTag.values[0] : 'all'" class="w-full" @update:model-value="typeof $event === 'string' && setFilter('tags', $event)">
                            <NativeSelectOption value="all">All tags</NativeSelectOption>
                            <NativeSelectOption v-for="tag in tags" :key="tag" :value="tag">{{ tag }}</NativeSelectOption>
                        </NativeSelect>
                    </div>
                    <div class="space-y-2">
                        <Label for="search-name-length">Minimum name length</Label>

                        <!-- Minimum name length -->
                        <Input
                            id="search-name-length"
                            type="number"
                            :model-value="minimumNameLength?.operator === 'range' ? minimumNameLength.min ?? 0 : 0"
                            :min="0"
                            :step="1"
                            @change="setFilter('nameLength', ($event.target as HTMLInputElement).value)" />
                    </div>

                    <!-- Clear filters -->
                    <Button type="button" variant="outline" size="sm" :disabled="!state.filters.length" @click="engine?.clearFilters()">
                        Clear filters
                    </Button>
                </section>

                <section class="space-y-3 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">Sources</h2>
                    <div v-for="source in state.sources" :key="source.sourceId" class="flex items-center justify-between gap-3 text-xs">
                        <span>{{ source.sourceLabel }}</span>
                        <span :class="[source.failed ? 'text-destructive' : 'text-foreground-muted']">{{ source.loadingMore ? 'loading more' : source.status }} · {{ source.resultCount }}<span v-if="source.totalCount !== null"> / {{ source.totalCount }}</span></span>
                    </div>
                </section>

                <section class="space-y-3 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">Live notes</h2>
                    <p class="text-xs text-foreground-muted">Add or remove a note to update its search source immediately.</p>
                    <div class="space-y-2">
                        <Label for="search-note-name">Name</Label>

                        <!-- Note name -->
                        <Input
                            id="search-note-name"
                            type="text"
                            v-model="noteName" />
                    </div>
                    <div class="space-y-2">
                        <Label for="search-note-description">Description</Label>

                        <!-- Note description -->
                        <Textarea id="search-note-description" v-model="noteDescription" />
                    </div>

                    <!-- Add note -->
                    <Button type="button" variant="primary" size="sm" :disabled="!noteName.trim()" @click="addNote">
                        Add note
                    </Button>

                    <div v-for="note in notes" :key="note.id" class="flex items-center justify-between gap-2">
                        <p class="min-w-0 truncate text-xs">{{ note.data.name }}</p>

                        <!-- Remove note -->
                        <Button type="button" variant="ghost" size="sm" @click="removeNote(note.id)">
                            Remove note
                        </Button>
                    </div>
                </section>
            </aside>
        </div>
    </div>
</template>
