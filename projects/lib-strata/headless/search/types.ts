export type SearchScalar = string | number | boolean | null;

export type SearchAttribute = SearchScalar | string[];

export type SearchMatchMode = 'fuzzy' | 'prefix' | 'substring' | 'literal';

export type SearchResultOrder = 'relevance' | 'source';

export type SearchItem<T> = {
    id: string;
    fields: Record<string, string>;
    attributes?: Record<string, SearchAttribute>;

    /** Opaque application-owned data, retained by reference. */
    data: T;
};

export type SearchFilter =
    | {field: string; operator: 'equals'; value: SearchScalar}
    | {field: string; operator: 'includes'; values: string[]; mode: 'any' | 'all'}
    | {field: string; operator: 'range'; type: 'number'; min?: number; max?: number}
    | {field: string; operator: 'range'; type: 'date'; min?: string; max?: string};

export type SearchMatch = {
    field: string;

    /** Start-inclusive, end-exclusive UTF-16 offsets in the original field text; literal occurrences retain separate adjacent ranges. */
    ranges: Array<[number, number]>;
};

export type SearchRequest = {
    query: string;
    filters: SearchFilter[];
    fields: Array<{name: string; weight: number}>;
    matchMode: SearchMatchMode;
    resultOrder: SearchResultOrder;
    caseSensitive: boolean;
    diacriticSensitive: boolean;
    limit: number;
    cursor: string | null;
    signal: AbortSignal;
};

export type SearchBatch<T> = {
    results: Array<{
        item: SearchItem<T>;

        /** A finite relevance score from 0 through 1, before source weighting. */
        score: number;
        matches: SearchMatch[];
    }>;
    nextCursor: string | null;
    totalCount?: number | null;
};

export type SearchSource<T> = {
    id: string;
    label: string;
    weight?: number;
} & (
    | {type: 'static'; items: readonly SearchItem<T>[]}
    | {
        type: 'live';
        collectItems: (request: {signal: AbortSignal}) => readonly SearchItem<T>[] | Promise<readonly SearchItem<T>[]>;

        /** Invalidate the complete local snapshot; the engine collects it again. */
        subscribe?: (invalidate: () => void) => () => void;
    }
    | {type: 'remote'; collectResults: (request: SearchRequest) => SearchBatch<T> | Promise<SearchBatch<T>>}
);

export type SearchResult<T> = {
    item: SearchItem<T>;
    sourceId: string;
    score: number;
    matches: SearchMatch[];
};

export type SearchGroup<T> = {
    sourceId: string;
    sourceLabel: string;
    results: SearchResult<T>[];
};

export type SearchSourceState = {
    sourceId: string;
    sourceLabel: string;
    status: 'idle' | 'loading' | 'indexing' | 'searching' | 'ready' | 'error';
    loading: boolean;
    indexing: boolean;
    searching: boolean;
    loadingMore: boolean;
    failed: boolean;
    resultCount: number;
    totalCount: number | null;
    hasMore: boolean;
};

export type SearchError = {
    id: string;
    message: string;
    metadata: unknown | null;
};

export type SearchState<T> = {
    config: SearchConfigSnapshot<T>;
    status: 'idle' | 'waiting' | 'searching' | 'ready' | 'error';
    query: string;
    filters: SearchFilter[];
    waiting: boolean;
    indexing: boolean;
    searching: boolean;
    loadingMore: boolean;
    results: SearchResult<T>[];
    groups: SearchGroup<T>[];
    sources: SearchSourceState[];
    resultCount: number;
    totalCount: number | null;
    hasResults: boolean;
    isEmpty: boolean;
    hasMore: boolean;
    hasSourceErrors: boolean;
};

export type SearchConfigInputFields<T> = {
    sources: SearchSource<T>[];
    fields: Array<{name: string; weight?: number}>;
    query?: string;
    filters?: SearchFilter[];
    matchMode?: SearchMatchMode;

    /** Relevance ranking by default; source order preserves configured sources and each snapshot/provider's item order. */
    resultOrder?: SearchResultOrder;
    caseSensitiveEnabled?: boolean;
    diacriticSensitiveEnabled?: boolean;
    minQueryLength?: number;
    debounceMs?: number;
    batchSize?: number;
    onChange?: (state: SearchState<T>) => void;
    onError?: (error: SearchError) => void;
};

export type SearchOptions<T> = {
    element: HTMLInputElement;
    config: SearchConfig<T>;
};

export type SearchConfigFields<T> = Required<Omit<SearchConfigInputFields<T>, 'onChange' | 'onError'>> & {
    onChange: SearchConfigInputFields<T>['onChange'];
    onError: SearchConfigInputFields<T>['onError'];
};

export type SearchEngine<T> = {
    readonly config: SearchReactiveConfig<T>;
    getState: () => SearchState<T>;
    subscribe: (listener: (state: SearchState<T>) => void) => () => void;
    clearQuery: () => boolean;
    clearFilters: () => boolean;

    /** Refresh immediately. False means ineligible, superseded, destroyed, or no source succeeded. */
    collectResults: () => Promise<boolean>;

    /** Load the next available pages. False means no page succeeded or work was superseded. */
    loadMore: () => Promise<boolean>;
    destroy: () => Promise<void>;
};

export type NormalizedText = {text: string; symbols: string[]; offsets: number[]; starts: number[]; ends: number[]};

export type IndexedText = NormalizedText & {words: Array<{start: number; end: number}>};

export type QueryToken = NormalizedText & {prefixLengths: number[]};

export type ParsedQuery = {text: string; tokens: QueryToken[]};

export type IndexItem<T> = {item: SearchItem<T>; fields: Map<string, IndexedText>};

export type FieldMatch = {field: string; token: number; quality: number; range: [number, number]};

export type FieldCandidate = {quality: number; start: number; end: number};

export type EditDistanceRows = [number[], number[], number[]];

export type SearchOperation = {controller: AbortController; cancelled: Promise<null>; settle: () => void; cancelYield: (() => void) | null};

export type SourceSession<T> = {
    source: SearchSource<T>;
    order: number;
    weight: number;
    index: Map<string, IndexItem<T>>;
    indexUsed: boolean;
    loaded: boolean;
    loading: boolean;
    indexing: boolean;
    loadFailed: boolean;
    searchFailed: boolean;
    subscriptionFailed: boolean;
    loadRevision: number;
    loadOperation: SearchOperation | null;
    loadPromise: Promise<boolean> | null;
    operation: SearchOperation | null;
    searching: boolean;
    loadingMore: boolean;
    succeeded: boolean;
    results: SearchResult<T>[];
    localResults: SearchBatch<T>['results'] | null;
    nextCursor: string | null;
    totalCount: number | null;
    consumedCursors: Set<string | null>;
};

export type SearchConfig<T = unknown> = {
    sources: SearchConfigInputFields<T>['sources'];
    fields: SearchConfigInputFields<T>['fields'];
    query?: SearchConfigInputFields<T>['query'];
    filters?: SearchConfigInputFields<T>['filters'];
    matching?: {
        mode?: SearchConfigInputFields<T>['matchMode'];
        caseSensitive?: {
            enabled?: SearchConfigInputFields<T>['caseSensitiveEnabled'];
        };
        diacriticSensitive?: {
            enabled?: SearchConfigInputFields<T>['diacriticSensitiveEnabled'];
        };
        minQueryLength?: SearchConfigInputFields<T>['minQueryLength'];
    };
    results?: {
        order?: SearchConfigInputFields<T>['resultOrder'];
        batchSize?: SearchConfigInputFields<T>['batchSize'];
    };
    scheduling?: {
        debounceMs?: SearchConfigInputFields<T>['debounceMs'];
    };
    events?: {
        onChange?: SearchConfigInputFields<T>['onChange'];
        onError?: SearchConfigInputFields<T>['onError'];
    };
};

export interface SearchReactiveConfigMatchingCaseSensitive<T = unknown> {
    enabled: SearchConfigFields<T>['caseSensitiveEnabled'];
}

export interface SearchReactiveConfigMatchingDiacriticSensitive<T = unknown> {
    enabled: SearchConfigFields<T>['diacriticSensitiveEnabled'];
}

export interface SearchReactiveConfigMatching<T = unknown> {
    mode: SearchConfigFields<T>['matchMode'];
    get caseSensitive(): SearchReactiveConfigMatchingCaseSensitive<T>;
    set caseSensitive(value: {
        enabled?: SearchConfigInputFields<T>['caseSensitiveEnabled'];
    });
    get diacriticSensitive(): SearchReactiveConfigMatchingDiacriticSensitive<T>;
    set diacriticSensitive(value: {
        enabled?: SearchConfigInputFields<T>['diacriticSensitiveEnabled'];
    });
    minQueryLength: SearchConfigFields<T>['minQueryLength'];
}

export interface SearchReactiveConfigResults<T = unknown> {
    order: SearchConfigFields<T>['resultOrder'];
    batchSize: SearchConfigFields<T>['batchSize'];
}

export interface SearchReactiveConfigScheduling<T = unknown> {
    debounceMs: SearchConfigFields<T>['debounceMs'];
}

export interface SearchReactiveConfigEvents<T = unknown> {
    onChange?: SearchConfigFields<T>['onChange'];
    onError?: SearchConfigFields<T>['onError'];
}

export interface SearchReactiveConfig<T = unknown> {
    sources: SearchConfigFields<T>['sources'];
    fields: SearchConfigFields<T>['fields'];
    query: SearchConfigFields<T>['query'];
    filters: SearchConfigFields<T>['filters'];
    get matching(): SearchReactiveConfigMatching<T>;
    set matching(value: {
        mode?: SearchConfigInputFields<T>['matchMode'];
        caseSensitive?: {
            enabled?: SearchConfigInputFields<T>['caseSensitiveEnabled'];
        };
        diacriticSensitive?: {
            enabled?: SearchConfigInputFields<T>['diacriticSensitiveEnabled'];
        };
        minQueryLength?: SearchConfigInputFields<T>['minQueryLength'];
    });
    get results(): SearchReactiveConfigResults<T>;
    set results(value: {
        order?: SearchConfigInputFields<T>['resultOrder'];
        batchSize?: SearchConfigInputFields<T>['batchSize'];
    });
    get scheduling(): SearchReactiveConfigScheduling<T>;
    set scheduling(value: {
        debounceMs?: SearchConfigInputFields<T>['debounceMs'];
    });
    get events(): SearchReactiveConfigEvents<T>;
    set events(value: {
        onChange?: SearchConfigInputFields<T>['onChange'];
        onError?: SearchConfigInputFields<T>['onError'];
    });
}

export type SearchConfigSnapshot<T = unknown> = Readonly<Omit<SearchReactiveConfig<T>, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
