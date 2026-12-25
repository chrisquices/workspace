import { createMergedProperties } from "#headless/core/merge-properties.js";
import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { SearchReactiveConfig } from "#headless/search/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { SearchConfigFields, SearchOptions, SearchEngine, SearchItem, SearchFilter, SearchMatch, SearchMatchMode, SearchRequest, SearchBatch, SearchSource, SearchResult, SearchGroup, SearchSourceState, SearchState, NormalizedText, IndexedText, QueryToken, ParsedQuery, IndexItem, FieldMatch, FieldCandidate, EditDistanceRows, SearchOperation, SourceSession } from "#headless/search/types.js";

export type { SearchConfigSnapshot, SearchReactiveConfig, SearchScalar, SearchAttribute, SearchMatchMode, SearchResultOrder, SearchItem, SearchFilter, SearchMatch, SearchRequest, SearchBatch, SearchSource, SearchResult, SearchGroup, SearchSourceState, SearchError, SearchState, SearchConfig, SearchOptions, SearchEngine } from "#headless/search/types.js";

export function createSearch<T>(options: SearchOptions<T>): SearchEngine<T> {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: input, config: config } = options;
    const {
        sources: sources,
        fields: fields,
        query: initialQuery = "",
        filters: initialFilters = [],
        matching: {
            mode: matchMode = "fuzzy",
            caseSensitive: {
                enabled: caseSensitiveEnabled = false,
            } = {},
            diacriticSensitive: {
                enabled: diacriticSensitiveEnabled = false,
            } = {},
            minQueryLength: minQueryLength = 1,
        } = {},
        results: {
            order: resultOrder = "relevance",
            batchSize: batchSize = 20,
        } = {},
        scheduling: {
            debounceMs: debounceMs = 150,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createSearch: 'options' must be an object.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createSearch: 'config' must be an options object.`);
        }

        if (!options.element || typeof options.element.value !== "string" || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function" || !options.element.ownerDocument?.defaultView || typeof options.element.ownerDocument.defaultView.setTimeout !== "function" || typeof options.element.ownerDocument.defaultView.clearTimeout !== "function" || typeof (options.element.ownerDocument.defaultView as Window & typeof globalThis).AbortController !== "function") {
            throw new TypeError(`createSearch: 'element' must be an input with an owner document, window, timers, and AbortController.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof SearchConfigFields<T>>) {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                sources: configValues.sources,
                fields: configValues.fields,
                query: configValues.query,
                filters: configValues.filters,
                matchMode: configValues.matchMode,
                resultOrder: configValues.resultOrder,
                caseSensitiveEnabled: configValues.caseSensitiveEnabled,
                diacriticSensitiveEnabled: configValues.diacriticSensitiveEnabled,
                minQueryLength: configValues.minQueryLength,
                debounceMs: configValues.debounceMs,
                batchSize: configValues.batchSize,
                onChange: configValues.onChange,
                onError: configValues.onError,
            }, update.values as Partial<SearchConfigFields<T>>, {
                [update.key]: update.value,
            });

            if (!Array.isArray(values.sources) || values.sources.length === 0) {
                throw new TypeError(`sources must be a non-empty array.`);
            }

            if (!Array.isArray(values.fields) || values.fields.length === 0) {
                throw new TypeError(`fields must be a non-empty array.`);
            }

            if (typeof values.query !== "string") {
                throw new TypeError(`query must be a string.`);
            }

            if (!Array.isArray(values.filters)) {
                throw new TypeError(`filters must be an array.`);
            }

            if (!["fuzzy", "prefix", "substring", "literal"].includes(values.matchMode)) {
                throw new TypeError(`matching.mode must be 'fuzzy', 'prefix', 'substring', or 'literal'.`);
            }

            if (!["relevance", "source"].includes(values.resultOrder)) {
                throw new TypeError(`results.order must be 'relevance' or 'source'.`);
            }

            if (typeof values.caseSensitiveEnabled !== "boolean") {
                throw new TypeError(`matching.caseSensitive.enabled must be a boolean.`);
            }

            if (typeof values.diacriticSensitiveEnabled !== "boolean") {
                throw new TypeError(`matching.diacriticSensitive.enabled must be a boolean.`);
            }

            if (!Number.isSafeInteger(values.minQueryLength) || values.minQueryLength < 0) {
                throw new TypeError(`matching.minQueryLength must be a non-negative safe integer.`);
            }

            if (!Number.isFinite(values.debounceMs) || values.debounceMs < 0 || values.debounceMs > 2_147_483_647) {
                throw new TypeError(`scheduling.debounceMs must be a finite number from 0 through 2147483647.`);
            }

            if (!Number.isSafeInteger(values.batchSize) || values.batchSize < 1) {
                throw new TypeError(`results.batchSize must be a positive safe integer.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            validateSearchFields(values.fields);
            validateSearchSources<T>(values.sources);
            validateFilters(values.filters);

            return !destroyed;
        }

        if (!Array.isArray(sources) || sources.length === 0) {
            throw new TypeError(`sources must be a non-empty array.`);
        }

        if (!Array.isArray(fields) || fields.length === 0) {
            throw new TypeError(`fields must be a non-empty array.`);
        }

        if (typeof initialQuery !== "string") {
            throw new TypeError(`query must be a string.`);
        }

        if (!Array.isArray(initialFilters)) {
            throw new TypeError(`filters must be an array.`);
        }

        if (!["fuzzy", "prefix", "substring", "literal"].includes(matchMode)) {
            throw new TypeError(`matching.mode must be 'fuzzy', 'prefix', 'substring', or 'literal'.`);
        }

        if (!["relevance", "source"].includes(resultOrder)) {
            throw new TypeError(`results.order must be 'relevance' or 'source'.`);
        }

        if (typeof caseSensitiveEnabled !== "boolean") {
            throw new TypeError(`matching.caseSensitive.enabled must be a boolean.`);
        }

        if (typeof diacriticSensitiveEnabled !== "boolean") {
            throw new TypeError(`matching.diacriticSensitive.enabled must be a boolean.`);
        }

        if (!Number.isSafeInteger(minQueryLength) || minQueryLength < 0) {
            throw new TypeError(`matching.minQueryLength must be a non-negative safe integer.`);
        }

        if (!Number.isFinite(debounceMs) || debounceMs < 0 || debounceMs > 2_147_483_647) {
            throw new TypeError(`scheduling.debounceMs must be a finite number from 0 through 2147483647.`);
        }

        if (!Number.isSafeInteger(batchSize) || batchSize < 1) {
            throw new TypeError(`results.batchSize must be a positive safe integer.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

        validateSearchFields(fields);
        validateSearchSources<T>(sources);
        validateFilters(initialFilters);
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const configValues: SearchConfigFields<T> = {
        sources: sources.map(createSourceSnapshot),
        fields: fields.map(createFieldSnapshot),
        query: initialQuery,
        filters: initialFilters.map(createFilterSnapshot),
        matchMode: matchMode,
        resultOrder: resultOrder,
        caseSensitiveEnabled: caseSensitiveEnabled,
        diacriticSensitiveEnabled: diacriticSensitiveEnabled,
        minQueryLength: minQueryLength,
        debounceMs: debounceMs,
        batchSize: batchSize,
        onChange: onChange,
        onError: onError,
    };
    let configurationRevision = 0;
    let indexConfigurationChanged = false;
    const ownerDocument = input.ownerDocument;
    const defaultView = ownerDocument.defaultView!;
    let fieldDefinitions = configValues.fields.map(function (field) {
        return ({
            name: field.name,
            weight: field.weight ?? 1,
        });
    });
    let maxFieldWeight = Math.max(...fieldDefinitions.map(function (field) { return field.weight; }));
    let sessions = configValues.sources.map(createSessionSnapshot);
    const sourceSessions = new Map(sessions.map(function (session) { return [session.source.id, session]; }));
    let maxSourceWeight = Math.max(...sessions.map(function (session) { return session.weight; }));
    const pendingOperations = new Set<SearchOperation>();
    let destroyed = false;
    let destroyPromise: Promise<void> | null = null;
    let settleDestruction!: (value: null) => void;
    const destruction = new Promise<null>(function (resolve) { settleDestruction = resolve; });
    let composing = false;
    let searchTimer: number | null = null;
    let waiting = false;
    let queryRevision = 0;
    let searchStarted = false;
    let paginationPromise: Promise<boolean> | null = null;
    let results: SearchResult<T>[] = [];
    let groups: SearchGroup<T>[] = createGroups(results);

    function init() {
        subscribe(function (state) {
            if (configValues.onChange) {
                callConsumer(configValues.onChange, state);
            }
        });

        try {
            applyQuery();
            registerAllEventListeners();
            loadSources();
            startSearchDelay();
            notify();
        } catch (error) {
            void destroy();
            throw error;
        }
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = [];
    const sourceCleanups: Array<() => void> = [];
    const boundSessions = new Set<SourceSession<T>>();

    function registerEventListener(target: EventTarget, type: string, handler: EventListener) {
        target.addEventListener(type, handler);
        cleanups.push(function () { target.removeEventListener(type, handler); });
    }

    function registerAllEventListeners() {

        // Query input and IME composition.
        registerEventListener(input, "input", handleInput);
        registerEventListener(input, "compositionstart", handleCompositionStart);
        registerEventListener(input, "compositionend", handleCompositionEnd);

        // Configured local collection invalidations.
        for (const session of sessions) {
            if (destroyed || sourceSessions.get(session.source.id) !== session) {
                return;
            }

            registerSourceSubscription(session.source.id);
        }
    }

    function registerSourceSubscription(sourceId: string) {
        if (destroyed) return;

        const session = sourceSessions.get(sourceId)!;

        if (boundSessions.has(session)) return;

        boundSessions.add(session);

        const source = session.source;

        if (source.type !== "live" || !source.subscribe) {
            return;
        }

        try {
            const unsubscribe = source.subscribe(function () {
                if (destroyed || sourceSessions.get(sourceId) !== session) {
                    return;
                }

                syncSource(sourceId);
            });

            if (typeof unsubscribe !== "function") {
                throw new TypeError(`createSearch: a source subscribe callback must return an unsubscribe function.`);
            }

            if (destroyed || sourceSessions.get(sourceId) !== session) {
                callConsumer(unsubscribe, undefined);

                return;
            }

            function removeSourceSubscription() { callConsumer(unsubscribe, undefined); }

            cleanups.push(removeSourceSubscription);
            sourceCleanups.push(removeSourceSubscription);
        } catch (error) {
            if (destroyed || sourceSessions.get(sourceId) !== session) {
                return;
            }

            session.subscriptionFailed = true;

            reportError("source-subscription-failed", "Changes to a search collection could not be observed.", {
                sourceId: sourceId,
                cause: error,
            });
        }
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier(getState);
    const subscribers = new WeakMap<(state: SearchState<T>) => void, (state: SearchState<T>) => void>();
    let lastState: SearchState<T> | null = null;

    function subscribe(listener: (state: SearchState<T>) => void) {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== "function") {
            throw new TypeError(`createSearch: 'listener' must be a function.`);
        }

        let wrapped = subscribers.get(listener);

        if (!wrapped) {
            wrapped = callListener;

            subscribers.set(listener, wrapped);
        }

        return notifier.subscribe(wrapped);

        function callListener() {
            callConsumer(listener, getState());
        }
    }

    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        const configChanged = configuration.hasChanges();

        if (destroyed) return;

        const state = getState();

        if (!configChanged && lastState && isSameState(state, lastState)) {
            return;
        }

        lastState = state;

        notifier.notify();
    }

    function getState(): SearchState<T> {
        const states = sessions.map(function (session): SearchSourceState {
            const failed = session.loadFailed || session.searchFailed || session.subscriptionFailed;
            let status: SearchSourceState["status"];

            if (session.indexing) {
                status = "indexing";
            } else if (session.loading) {
                status = "loading";
            } else if (session.searching || session.loadingMore) {
                status = "searching";
            } else if (failed) {
                status = "error";
            } else {
                status = session.succeeded ? "ready" : "idle";
            }

            return {
                sourceId: session.source.id,
                sourceLabel: session.source.label,
                status: status,
                loading: session.loading,
                indexing: session.indexing,
                searching: session.searching,
                loadingMore: session.loadingMore,
                failed: failed,
                resultCount: session.results.length,
                totalCount: session.totalCount,
                hasMore: session.nextCursor !== null,
            };
        });
        const searching = states.some(function (source) { return source.searching; });
        const loadingMore = states.some(function (source) { return source.loadingMore; });
        const hasSourceErrors = states.some(function (source) { return source.failed; });
        const hasMore = states.some(function (source) { return source.hasMore; });
        let status: SearchState<T>["status"];

        if (waiting) {
            status = "waiting";
        } else if (searching || loadingMore) {
            status = "searching";
        } else if (!searchStarted) {
            status = "idle";
        } else if (sessions.some(function (session) { return session.succeeded; })) {
            status = "ready";
        } else {
            status = "error";
        }

        const total = searchStarted && !hasSourceErrors && states.every(function (source) { return source.totalCount !== null; }) ? states.reduce(function (sum, source) { return sum + source.totalCount!; }, 0) : null;

        return {
            config: configuration.getSnapshot(),
            status: status,
            query: configValues.query,
            filters: configValues.filters.map(createFilterSnapshot),
            waiting: waiting,
            indexing: states.some(function (source) { return source.indexing; }),
            searching: searching,
            loadingMore: loadingMore,
            results: results.map(createResultSnapshot),
            groups: groups.map(function (group) {
                return ({
                    sourceId: group.sourceId,
                    sourceLabel: group.sourceLabel,
                    results: group.results.map(createResultSnapshot),
                });
            }),
            sources: states,
            resultCount: results.length,
            totalCount: total !== null && Number.isSafeInteger(total) ? total : null,
            hasResults: results.length > 0,
            isEmpty: status === "ready" && !hasSourceErrors && !hasMore && results.length === 0,
            hasMore: hasMore,
            hasSourceErrors: hasSourceErrors,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<SearchConfigFields<T>, SearchReactiveConfig<T>>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        snapshot: function (value, path) {
            if (path.length === 2 && path[0] === "sources" && isRecord(value)) {
                validateSearchSources<T>([value as SearchSource<T>]);

                return createSourceSnapshot(value as SearchSource<T>);
            }

            return value;
        },

        isOpaque: function (_value, path) { return path.length === 5 && path[0] === "sources" && path[2] === "items" && path[4] === "data"; },

        apply: {
            sources: function (value) {
                configValues.sources = value.map(createSourceSnapshot);

                syncSearchConfig(true);
            },

            fields: function (value) {
                configValues.fields = value.map(createFieldSnapshot);

                syncSearchConfig(true);
            },

            query: setQuery,
            filters: setFilters,

            matchMode: function (value) {
                if (configValues.matchMode !== value) {
                    configValues.matchMode = value;

                    syncSearchConfig(false);
                }
            },

            resultOrder: function (value) {
                if (configValues.resultOrder !== value) {
                    configValues.resultOrder = value;

                    syncSearchConfig(false);
                }
            },

            caseSensitiveEnabled: function (value) {
                if (configValues.caseSensitiveEnabled !== value) {
                    configValues.caseSensitiveEnabled = value;

                    syncSearchConfig(true);
                }
            },

            diacriticSensitiveEnabled: function (value) {
                if (configValues.diacriticSensitiveEnabled !== value) {
                    configValues.diacriticSensitiveEnabled = value;

                    syncSearchConfig(true);
                }
            },

            minQueryLength: function (value) {
                if (configValues.minQueryLength !== value) {
                    configValues.minQueryLength = value;

                    syncSearchConfig(false);
                }
            },

            debounceMs: function (value) {
                if (configValues.debounceMs !== value) {
                    configValues.debounceMs = value;
                    if (waiting) startSearchDelay();

                    notify();
                }
            },

            batchSize: function (value) {
                if (configValues.batchSize !== value) {
                    configValues.batchSize = value;

                    syncSearchConfig(false);
                }
            },

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (!destroyed) {
                reportError("config-update-failed", "A search setting could not be updated.", {
                    key: update.key,
                    error: error,
                });
            }
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    function syncSearchConfig(reindex: boolean) {
        indexConfigurationChanged = indexConfigurationChanged || reindex;
        const revision = ++configurationRevision;

        clearSearch();

        if (destroyed || revision !== configurationRevision) {
            return;
        }

        if (indexConfigurationChanged) {
            indexConfigurationChanged = false;
            const previous = sessions;
            const operations = previous.map(function (session) {
                const operation = session.loadOperation;

                session.loadRevision++;
                session.loadOperation = null;
                session.loadPromise = null;
                return operation;
            });

            sessions = configValues.sources.map(createSessionSnapshot);

            sourceSessions.clear();
            boundSessions.clear();

            for (const session of sessions) sourceSessions.set(session.source.id, session);

            fieldDefinitions = configValues.fields.map(function (field) {
                return {
                    name: field.name,
                    weight: field.weight ?? 1,
                };
            });
            maxFieldWeight = Math.max(...fieldDefinitions.map(function (field) { return field.weight; }));
            maxSourceWeight = Math.max(...sessions.map(function (session) { return session.weight; }));

            clearResults();

            const detached = sourceCleanups.splice(0);

            for (const cleanup of detached) {
                const index = cleanups.indexOf(cleanup);

                if (index !== -1) cleanups.splice(index, 1);
            }

            for (const operation of operations) clearOperation(operation);

            for (const cleanup of detached) cleanup();
        } else {
            clearResults();
        }

        for (const session of sessions) {
            if (destroyed || revision !== configurationRevision) {
                return;
            }

            registerSourceSubscription(session.source.id);
        }

        loadSources();

        if (destroyed || revision !== configurationRevision) {
            return;
        }

        startSearchDelay();
        notify();
    }

    // endregion

    // region --- Source Validation ------------------------------------------------------------------------------------
    function validateSourceBatch(value: unknown, session: SourceSession<T>, request: SearchRequest): asserts value is SearchBatch<T> {
        if (!isRecord(value) || !Array.isArray(value.results) || value.results.length > request.limit || (value.nextCursor !== null && (typeof value.nextCursor !== "string" || !value.nextCursor.trim()))) {
            throw new TypeError(`createSearch: a source batch requires results within the requested limit and a non-empty nextCursor or null.`);
        }

        if (value.totalCount !== undefined && value.totalCount !== null && (typeof value.totalCount !== "number" || !Number.isSafeInteger(value.totalCount) || value.totalCount < 0)) {
            throw new TypeError(`createSearch: a batch totalCount must be a non-negative safe integer or null.`);
        }

        validateSourceItems(value.results.map(function (result) { return isRecord(result) ? result.item : null; }));

        const existingIds = new Set(session.results.map(function (result) { return result.item.id; }));
        const requiresMatches = request.matchMode === "literal" && createNormalizedText(request.query, request.caseSensitive, request.diacriticSensitive).text.length > 0;

        for (const result of value.results) {
            if (!Number.isFinite(result.score) || result.score < 0 || result.score > 1 || !Array.isArray(result.matches)) {
                throw new TypeError(`createSearch: every batch result requires a finite score from 0 through 1 and a matches array.`);
            }

            if (existingIds.has(result.item.id)) {
                throw new TypeError(`createSearch: a source page cannot repeat an already loaded item id.`);
            }

            if (requiresMatches && result.matches.length === 0) {
                throw new TypeError(`createSearch: a non-empty literal query requires occurrence ranges for every result.`);
            }

            const names = new Set<string>();

            for (const match of result.matches) {
                if (!isRecord(match) || typeof match.field !== "string" || !fieldDefinitions.some(function (field) { return field.name === match.field; }) || !Object.hasOwn(result.item.fields, match.field) || names.has(match.field) || !Array.isArray(match.ranges) || match.ranges.length === 0) {
                    throw new TypeError(`createSearch: matches must reference unique configured fields with original-text ranges.`);
                }

                names.add(match.field);

                const text = result.item.fields[match.field];
                let previousEnd = 0;

                for (const range of match.ranges) {
                    if (!Array.isArray(range) || range.length !== 2 || !Number.isSafeInteger(range[0]) || !Number.isSafeInteger(range[1]) || range[0] < previousEnd || range[1] <= range[0] || range[1] > text.length || !isTextBoundary(text, range[0]) || !isTextBoundary(text, range[1])) {
                        throw new TypeError(`createSearch: match ranges must be sorted, non-overlapping UTF-16 boundaries in the original text.`);
                    }

                    previousEnd = range[1];
                }
            }
        }

        const count = session.results.length + value.results.length;
        const total = value.totalCount ?? session.totalCount;

        if (session.totalCount !== null && value.totalCount != null && session.totalCount !== value.totalCount) {
            throw new TypeError(`createSearch: a source totalCount must remain consistent across pages.`);
        }

        if (total !== null && (total < count || (value.nextCursor === null ? total !== count : total <= count))) {
            throw new TypeError(`createSearch: totalCount must agree with the loaded results and pagination cursor.`);
        }

        if (value.nextCursor !== null && (value.results.length === 0 || value.nextCursor === request.cursor || session.consumedCursors.has(value.nextCursor))) {
            throw new TypeError(`createSearch: a next cursor must advance to an unseen page after a non-empty batch.`);
        }
    }

    // endregion

    // region --- Query and Filters ------------------------------------------------------------------------------------
    function setQuery(value: string): boolean {
        if (destroyed) return false;

        validateQuery(value);

        if (configValues.query === value) {
            applyQuery();

            return false;
        }

        configValues.query = value;

        applyQuery();

        const revision = clearSearch();

        if (destroyed || revision !== queryRevision) {
            return true;
        }

        clearResults();
        startSearchDelay();
        notify();

        return true;
    }

    function clearQuery(): boolean {
        return setQuery("");
    }

    function setFilters(value: SearchFilter[]): boolean {
        if (destroyed) return false;

        validateFilters(value);

        const next = value.map(createFilterSnapshot);

        if (JSON.stringify(configValues.filters) === JSON.stringify(next)) {
            return false;
        }

        configValues.filters = next;
        const revision = clearSearch();

        if (destroyed || revision !== queryRevision) {
            return true;
        }

        clearResults();
        startSearchDelay();
        notify();

        return true;
    }

    function clearFilters(): boolean {
        return setFilters([]);
    }

    function applyQuery() {
        if (input.value !== configValues.query) {
            input.value = configValues.query;
        }
    }

    function startSearchDelay() {
        if (destroyed) return;

        clearSearchDelay();

        if (composing || !isQueryEligible()) return;

        waiting = true;
        searchTimer = defaultView.setTimeout(
            function () {
                searchTimer = null;
                waiting = false;
                if (!destroyed) void collectResults();
            },
            configValues.debounceMs,
        );
    }

    function clearSearchDelay() {
        if (searchTimer !== null) {
            defaultView.clearTimeout(searchTimer);
        }

        searchTimer = null;
        waiting = false;
    }

    function isQueryEligible() {
        const value = configValues.matchMode === "literal" ? configValues.query : configValues.query.trim();

        return createNormalizedText(value, configValues.caseSensitiveEnabled, configValues.diacriticSensitiveEnabled).symbols.length >= configValues.minQueryLength;
    }

    // endregion

    // region --- Sources and Indexing ---------------------------------------------------------------------------------
    function loadSources() {
        if (destroyed) return;

        for (const session of sessions) {
            if (destroyed || sourceSessions.get(session.source.id) !== session) {
                return;
            }

            void loadSource(session.source.id);
        }
    }

    function loadSource(sourceId: string): Promise<boolean> {
        if (destroyed) return Promise.resolve(false);

        const session = sourceSessions.get(sourceId)!;

        if (session.loaded) return Promise.resolve(true);
        if (session.loadPromise) return session.loadPromise;

        const operation = createOperation();
        const revision = ++session.loadRevision;

        session.loadOperation = operation;
        session.loading = session.source.type === "live";
        session.indexing = session.source.type === "static";
        session.loadFailed = false;
        const pending = Promise
            .resolve()
            .then(async function () {
                try {
                    if (destroyed || operation.controller.signal.aborted) {
                        return false;
                    }

                    const source = session.source;

                    if (source.type === "remote") {
                        return true;
                    }

                    const items = source.type === "static"
                        ? source.items
                        : await resolveOperation(Promise.resolve(source.collectItems({
                                signal: operation.controller.signal,
                            })), operation);

                    if (destroyed || revision !== session.loadRevision || operation.controller.signal.aborted) {
                        return false;
                    }

                    if (source.type === "live") {
                        validateSourceItems(items);
                    }

                    const snapshot = source.type === "live" ? items!.map(createItemSnapshot) : items!;

                    session.loading = false;
                    session.indexing = true;

                    notify();

                    if (destroyed || revision !== session.loadRevision || operation.controller.signal.aborted) {
                        return false;
                    }

                    const indexed = await syncIndex(sourceId, snapshot, revision, operation);

                    if (!indexed || destroyed || revision !== session.loadRevision || operation.controller.signal.aborted) {
                        return false;
                    }

                    session.loaded = true;
                    return true;
                } catch (error) {
                    if (destroyed || revision !== session.loadRevision || operation.controller.signal.aborted) {
                        return false;
                    }

                    session.loadFailed = true;

                    clearIndex(sourceId);
                    reportError("source-load-failed", "The search collection could not be loaded.", {
                        sourceId: sourceId,
                        cause: error,
                    });

                    return false;
                } finally {
                    pendingOperations.delete(operation);

                    if (session.loadOperation === operation) {
                        session.loadOperation = null;
                        session.loadPromise = null;
                        session.loading = false;
                        session.indexing = false;

                        notify();
                    }
                }
            });

        session.loadPromise = pending;

        notify();

        return pending;
    }

    function createIndexItem(item: SearchItem<T>): IndexItem<T> {
        const snapshot = createItemSnapshot(item);

        return {
            item: snapshot,
            fields: new Map(fieldDefinitions
                .filter(function (field) { return Object.hasOwn(snapshot.fields, field.name); })
                .map(function (field) { return [field.name, createIndexedText(snapshot.fields[field.name], configValues.caseSensitiveEnabled, configValues.diacriticSensitiveEnabled)]; })),
        };
    }

    async function syncIndex(sourceId: string, items: readonly SearchItem<T>[], revision: number, operation: SearchOperation): Promise<boolean> {
        const session = sourceSessions.get(sourceId)!;

        if (destroyed || revision !== session.loadRevision || operation.controller.signal.aborted) {
            return false;
        }

        const previousIndex = session.index;
        const next = new Map<string, IndexItem<T>>();
        let sliceStartedAt = defaultView.performance?.now() ?? Date.now();

        for (let index = 0; index < items.length; index++) {
            const item = items[index];
            const previous = previousIndex.get(item.id);

            next.set(item.id, previous && isSameItem(previous.item, item) ? previous : createIndexItem(item));

            if (index + 1 < items.length && (defaultView.performance?.now() ?? Date.now()) - sliceStartedAt >= 4) {
                await resolveYield(operation);

                if (destroyed || revision !== session.loadRevision || operation.controller.signal.aborted) {
                    return false;
                }

                sliceStartedAt = defaultView.performance?.now() ?? Date.now();
            }
        }

        if (destroyed || revision !== session.loadRevision || operation.controller.signal.aborted) {
            return false;
        }

        session.index = next;
        session.indexUsed = false;
        session.localResults = null;
        return true;
    }

    function clearIndex(sourceId: string) {
        const session = sourceSessions.get(sourceId)!;

        session.index.clear();

        session.indexUsed = false;
        session.localResults = null;
        session.loaded = session.source.type === "remote";
    }

    function syncSource(sourceId: string) {
        if (destroyed) return;

        const session = sourceSessions.get(sourceId)!;

        if (session.source.type !== "live") return;

        const revision = ++session.loadRevision;
        const loadOperation = session.loadOperation;
        const searchOperation = session.operation;

        session.loadOperation = null;
        session.loadPromise = null;
        session.loaded = false;
        session.loading = false;
        session.indexing = false;
        session.operation = null;
        session.searching = false;
        session.loadingMore = false;
        session.searchFailed = false;
        session.succeeded = false;
        session.results = [];
        session.localResults = null;
        session.nextCursor = null;
        session.totalCount = null;

        session.consumedCursors.clear();
        syncResults();
        clearOperation(loadOperation);
        clearOperation(searchOperation);

        if (destroyed || revision !== session.loadRevision) {
            return;
        }

        if (searchStarted && !waiting && !composing && isQueryEligible()) {
            void collectSourceResults(sourceId, null, queryRevision);
        } else {
            void loadSource(sourceId);
        }

        notify();
    }

    // endregion

    // region --- Matching and Ranking ---------------------------------------------------------------------------------
    const editDistanceRows: EditDistanceRows = [
        [],
        [],
        [],
    ];

    function parseQuery(request: SearchRequest): ParsedQuery {
        const normalized = createNormalizedText(request.matchMode === "literal" ? request.query : request.query.trim(), request.caseSensitive, request.diacriticSensitive);

        const literalTokens = request.matchMode === "literal" && normalized.text ? [createQueryToken(normalized)] : [];

        return {
            text: normalized.text,
            tokens: request.matchMode === "literal"
                ? literalTokens
                : normalized.text
                        .split(/\s+/u)
                        .filter(Boolean)
                        .map(function (token) { return createQueryToken(createNormalizedText(token, true, true)); }),
        };
    }

    function isFilterMatch(item: SearchItem<T>, constraints: SearchFilter[]) {
        return constraints.every(function (filter) {
            if (!item.attributes || !Object.hasOwn(item.attributes, filter.field)) {
                return false;
            }

            const value = item.attributes[filter.field];

            if (filter.operator === "equals") {
                return value === filter.value;
            }

            if (filter.operator === "includes") {
                if (!Array.isArray(value)) return false;

                return filter.mode === "all" ? filter.values.every(function (entry) { return value.includes(entry); }) : filter.values.some(function (entry) { return value.includes(entry); });
            }

            if (filter.type === "number") {
                return typeof value === "number" && (filter.min === undefined || value >= filter.min) && (filter.max === undefined || value <= filter.max);
            }

            if (!isDateValue(value)) return false;

            const date = Date.parse(value);

            return (filter.min === undefined || date >= Date.parse(filter.min)) && (filter.max === undefined || date <= Date.parse(filter.max));
        });
    }

    function* findMatches(item: IndexItem<T>, parsed: ParsedQuery, mode: SearchMatchMode): Generator<null, FieldMatch[] | null> {
        const matches: FieldMatch[] = [];

        for (let tokenIndex = 0; tokenIndex < parsed.tokens.length; tokenIndex++) {
            const token = parsed.tokens[tokenIndex];
            let found = false;

            for (const [name, field] of item.fields) {
                if (mode === "literal") {
                    let previousEnd = 0;

                    for (const match of findFieldCandidates(field, token)) {
                        if (!match) {
                            yield null;
                            continue;
                        }

                        const start = field.starts[match.start];
                        const end = field.ends[match.end - 1];

                        if (start < previousEnd) continue;

                        previousEnd = end;
                        found = true;

                        matches.push({
                            field: name,
                            token: tokenIndex,
                            quality: match.quality,
                            range: [start, end],
                        });
                    }

                    yield null;
                } else {
                    const match = findFieldMatch(field, token, mode);

                    if (!match) continue;

                    found = true;

                    matches.push({
                        field: name,
                        token: tokenIndex,
                        quality: match.quality,
                        range: [field.starts[match.start], field.ends[match.end - 1]],
                    });
                }
            }

            if (!found) return null;
        }

        return matches;
    }

    function findFieldMatch(field: IndexedText, token: QueryToken, mode: SearchMatchMode): FieldCandidate | null {
        let best: FieldCandidate | null = null;

        for (const match of findFieldCandidates(field, token)) {
            if (!match || (mode === "prefix" && match.quality < 0.9)) {
                continue;
            }

            if (!best || match.quality > best.quality) {
                best = match;
            }

            if (match.quality >= 0.9) return best;
        }

        if (best || mode !== "fuzzy" || token.symbols.length < 3) {
            return best;
        }

        const limit = token.symbols.length < 6 ? 1 : 2;
        const minLength = Math.max(1, token.symbols.length - limit);

        for (const word of field.words) {
            const start = word.start;
            const maxLength = Math.min(word.end - start, token.symbols.length + limit);

            if (maxLength < minLength) continue;

            if (!isNormalizedBoundary(field, start)) {
                continue;
            }

            const distances = resolvePrefixDistances(token.symbols, field.symbols, start, maxLength, limit, editDistanceRows);

            for (let length = minLength; length <= maxLength; length++) {
                if (!isNormalizedBoundary(field, start + length)) {
                    continue;
                }

                const distance = distances[length];

                if (distance > limit) continue;

                const quality = 0.75 * (1 - distance / Math.max(length, token.symbols.length));

                if (!best || quality > best.quality) {
                    best = {
                        quality: quality,
                        start: start,
                        end: start + length,
                    };
                }
            }
        }

        return best;
    }

    function resolveMatchScore(item: IndexItem<T>, matches: FieldMatch[], parsed: ParsedQuery) {
        if (!parsed.tokens.length) return 0;

        let exactWeight = 0;

        for (const field of fieldDefinitions) {
            if (item.fields.get(field.name)?.text === parsed.text) {
                exactWeight = Math.max(exactWeight, field.weight);
            }
        }

        if (exactWeight) {
            return 0.96 + 0.04 * (exactWeight / maxFieldWeight);
        }

        let sum = 0;

        for (let token = 0; token < parsed.tokens.length; token++) {
            let best = 0;

            for (const match of matches) {
                if (match.token !== token) continue;

                const field = fieldDefinitions.find(function (field) { return field.name === match.field; })!;

                best = Math.max(best, match.quality * (field.weight / maxFieldWeight));
            }

            sum += best;
        }

        return sum / parsed.tokens.length;
    }

    function resolveResultOrder(values: SearchResult<T>[]) {
        if (configValues.resultOrder === "source") {
            return values;
        }

        return values.sort(function (left, right) {
            const leftSource = sourceSessions.get(left.sourceId)!;
            const rightSource = sourceSessions.get(right.sourceId)!;
            const difference = right.score * (rightSource.weight / maxSourceWeight) - left.score * (leftSource.weight / maxSourceWeight);

            return difference || leftSource.order - rightSource.order || getIdOrder(left.item.id, right.item.id);
        });
    }

    // endregion

    // region --- Search Execution -------------------------------------------------------------------------------------
    function collectResults(): Promise<boolean> {
        if (destroyed || composing) {
            return Promise.resolve(false);
        }

        const revision = clearSearch();

        if (destroyed || revision !== queryRevision) {
            return Promise.resolve(false);
        }

        clearResults();

        if (!isQueryEligible()) {
            notify();

            return Promise.resolve(false);
        }

        searchStarted = true;

        for (const session of sessions) {
            if (session.source.type === "live" && session.indexUsed) {
                session.loaded = false;
            }
        }

        const pending = sessions.map(function (session) { return collectSourceResults(session.source.id, null, revision); });

        notify();

        return Promise
            .all(pending)
            .then(function (outcomes) {
                return !destroyed && revision === queryRevision && outcomes.some(Boolean);
            });
    }

    async function collectLocalResults(sourceId: string, request: SearchRequest, operation: SearchOperation): Promise<SearchBatch<T> | null> {
        const session = sourceSessions.get(sourceId)!;

        if (!session.localResults) {
            const parsed = parseQuery(request);
            const found: SearchBatch<T>["results"] = [];
            let sliceStartedAt = defaultView.performance?.now() ?? Date.now();

            for (const item of session.index.values()) {
                if (isFilterMatch(item.item, request.filters)) {
                    const matching = findMatches(item, parsed, request.matchMode);
                    let step = matching.next();

                    while (!step.done) {
                        if ((defaultView.performance?.now() ?? Date.now()) - sliceStartedAt >= 4) {
                            await resolveYield(operation);

                            if (destroyed || operation.controller.signal.aborted) {
                                return null;
                            }

                            sliceStartedAt = defaultView.performance?.now() ?? Date.now();
                        }

                        step = matching.next();
                    }

                    if (step.value !== null) {
                        found.push({
                            item: item.item,
                            score: resolveMatchScore(item, step.value, parsed),
                            matches: createMatches(step.value, request.matchMode !== "literal"),
                        });
                    }
                }

                if ((defaultView.performance?.now() ?? Date.now()) - sliceStartedAt >= 4) {
                    await resolveYield(operation);

                    if (destroyed || operation.controller.signal.aborted) {
                        return null;
                    }

                    sliceStartedAt = defaultView.performance?.now() ?? Date.now();
                }
            }

            if (request.resultOrder === "relevance") {
                found.sort(function (left, right) {
                    return right.score - left.score || getIdOrder(left.item.id, right.item.id);
                });
            }

            if (destroyed || operation.controller.signal.aborted) {
                return null;
            }

            session.localResults = found;
            session.indexUsed = true;
        }

        const offset = request.cursor === null ? 0 : Number(request.cursor);
        const end = Math.min(offset + request.limit, session.localResults.length);

        return {
            results: session.localResults.slice(offset, end),
            nextCursor: end < session.localResults.length ? String(end) : null,
            totalCount: session.localResults.length,
        };
    }

    async function callSource(sourceId: string, request: SearchRequest, operation: SearchOperation): Promise<SearchBatch<T> | null> {
        if (destroyed || operation.controller.signal.aborted) {
            return null;
        }

        const session = sourceSessions.get(sourceId)!;

        try {
            if (session.source.type !== "remote") {
                return await collectLocalResults(sourceId, request, operation);
            }

            const boundaryRequest = {
                query: request.query,
                matchMode: request.matchMode,
                resultOrder: request.resultOrder,
                caseSensitive: request.caseSensitive,
                diacriticSensitive: request.diacriticSensitive,
                limit: request.limit,
                cursor: request.cursor,
                signal: request.signal,
                filters: request.filters.map(createFilterSnapshot),
                fields: request.fields.map(function (field) {
                    return ({
                        name: field.name,
                        weight: field.weight,
                    });
                }),
            };
            const batch = await resolveOperation(Promise.resolve(session.source.collectResults(boundaryRequest)), operation);

            if (destroyed || operation.controller.signal.aborted) {
                return null;
            }

            validateSourceBatch(batch, session, request);

            return {
                results: batch.results.map(function (result) {
                    const matches = result.matches.map(createMatchSnapshot);

                    if (request.matchMode === "literal") {
                        matches.sort(function (left, right) { return request.fields.findIndex(function (field) { return field.name === left.field; }) - request.fields.findIndex(function (field) { return field.name === right.field; }); });
                    }

                    return {
                        item: createItemSnapshot(result.item),
                        score: result.score,
                        matches: matches,
                    };
                }),
                nextCursor: batch.nextCursor,
                totalCount: batch.totalCount,
            };
        } catch (error) {
            if (destroyed || operation.controller.signal.aborted) {
                return null;
            }

            session.searchFailed = true;

            reportError("source-search-failed", "Results from a search source could not be loaded.", {
                sourceId: sourceId,
                cause: error,
            });

            return null;
        }
    }

    function createResult(sourceId: string, match: SearchBatch<T>["results"][number]): SearchResult<T> {
        return {
            item: match.item,
            sourceId: sourceId,
            score: match.score,
            matches: match.matches,
        };
    }

    function collectSourceResults(sourceId: string, cursor: string | null, revision: number): Promise<boolean> {
        if (destroyed || revision !== queryRevision) {
            return Promise.resolve(false);
        }

        const session = sourceSessions.get(sourceId)!;

        if (session.operation || session.consumedCursors.has(cursor)) {
            return Promise.resolve(false);
        }

        const operation = createOperation();
        const request: SearchRequest = {
            query: configValues.query,
            filters: configValues.filters.map(createFilterSnapshot),
            fields: fieldDefinitions.map(function (field) {
                return ({
                    name: field.name,
                    weight: field.weight,
                });
            }),
            matchMode: configValues.matchMode,
            resultOrder: configValues.resultOrder,
            caseSensitive: configValues.caseSensitiveEnabled,
            diacriticSensitive: configValues.diacriticSensitiveEnabled,
            limit: configValues.batchSize,
            cursor: cursor,
            signal: operation.controller.signal,
        };

        session.operation = operation;
        session.searching = cursor === null;
        session.loadingMore = cursor !== null;
        session.searchFailed = false;
        return Promise
            .resolve()
            .then(async function () {
                try {
                    if (destroyed || operation.controller.signal.aborted) {
                        return false;
                    }

                    const loaded = await resolveOperation(loadSource(sourceId), operation);

                    if (!loaded || destroyed || revision !== queryRevision || operation.controller.signal.aborted) {
                        return false;
                    }

                    const batch = await callSource(sourceId, request, operation);

                    if (!batch || destroyed || revision !== queryRevision || operation.controller.signal.aborted) {
                        return false;
                    }

                    for (const match of batch.results) session.results.push(createResult(sourceId, match));

                    session.nextCursor = batch.nextCursor;
                    session.totalCount = batch.nextCursor === null ? session.results.length : batch.totalCount ?? session.totalCount;

                    session.consumedCursors.add(cursor);

                    session.succeeded = true;
                    return true;
                } finally {
                    pendingOperations.delete(operation);

                    if (session.operation === operation) {
                        session.operation = null;
                        session.searching = false;
                        session.loadingMore = false;

                        syncResults();
                        notify();
                    }
                }
            });
    }

    function clearSearch() {
        clearSearchDelay();

        const revision = ++queryRevision;

        paginationPromise = null;
        const operations = sessions.map(function (session) { return session.operation; });

        for (const session of sessions) {
            session.operation = null;
            session.searching = false;
            session.loadingMore = false;
        }

        // Abort dispatches provider listeners synchronously. Detach every old operation first.
        for (const operation of operations) clearOperation(operation);

        return revision;
    }

    // endregion

    // region --- Results and Pagination -------------------------------------------------------------------------------
    function loadMore(): Promise<boolean> {
        if (destroyed || !searchStarted || waiting || composing) {
            return Promise.resolve(false);
        }

        if (paginationPromise) return paginationPromise;

        if (sessions.some(function (session) { return session.searching; })) {
            return Promise.resolve(false);
        }

        const available = sessions.filter(function (session) { return session.nextCursor !== null && !session.operation; });

        if (!available.length) {
            return Promise.resolve(false);
        }

        const revision = queryRevision;
        const pending = Promise
            .all(available.map(function (session) { return collectSourceResults(session.source.id, session.nextCursor, revision); }))
            .then(function (outcomes) {
                return !destroyed && revision === queryRevision && outcomes.some(Boolean);
            });

        paginationPromise = pending;
        void pending.then(function () {
            if (paginationPromise === pending) {
                paginationPromise = null;
            }
        });

        notify();

        return pending;
    }

    function syncResults() {
        if (destroyed) return;

        results = resolveResultOrder(sessions.flatMap(function (session) { return session.results; }));
        groups = createGroups(results);
    }

    function createGroups(values: SearchResult<T>[]): SearchGroup<T>[] {
        return sessions.map(function (session) {
            return ({
                sourceId: session.source.id,
                sourceLabel: session.source.label,
                results: values.filter(function (result) { return result.sourceId === session.source.id; }),
            });
        });
    }

    function clearResults() {
        searchStarted = false;

        for (const session of sessions) {
            session.results = [];
            session.localResults = null;
            session.nextCursor = null;
            session.totalCount = null;
            session.succeeded = false;
            session.searchFailed = false;

            session.consumedCursors.clear();
        }

        results = [];
        groups = createGroups(results);
    }

    // endregion

    // region --- Input ------------------------------------------------------------------------------------------------
    function handleInput(event: Event) {
        if (destroyed) return;

        if ((event as InputEvent).isComposing && !composing) {
            handleCompositionStart();
        }

        setQuery(input.value);
    }

    function handleCompositionStart() {
        if (destroyed || composing) return;

        composing = true;
        const revision = clearSearch();

        if (destroyed || revision !== queryRevision) return;

        clearResults();
        notify();
    }

    function handleCompositionEnd() {
        if (destroyed || !composing) return;

        composing = false;
        if (setQuery(input.value)) return;

        startSearchDelay();
        notify();
    }

    // endregion

    // region --- Operations -------------------------------------------------------------------------------------------
    function createOperation(): SearchOperation {
        const controller = new (defaultView as Window & typeof globalThis).AbortController();
        let resolveCancellation!: (value: null) => void;
        const cancelled = new Promise<null>(function (resolve) { resolveCancellation = resolve; });
        const operation: SearchOperation = {
            controller: controller,
            cancelled: cancelled,
            settle: settleCancellation,
            cancelYield: null,
        };

        pendingOperations.add(operation);

        return operation;

        function settleCancellation() {
            resolveCancellation(null);
        }
    }

    function clearOperation(operation: SearchOperation | null) {
        if (!operation) return;

        operation.cancelYield?.();

        operation.cancelYield = null;

        operation.settle();
        pendingOperations.delete(operation);
        operation.controller.abort();
    }

    function resolveOperation<R>(pending: Promise<R>, operation: SearchOperation): Promise<R | null> {
        return Promise.race([pending, operation.cancelled, destruction]);
    }

    function resolveYield(operation: SearchOperation): Promise<void> {
        return new Promise(function (resolve) {
            const timer = defaultView.setTimeout(settleYield, 0);

            operation.cancelYield = settleYield;

            function settleYield() {
                defaultView.clearTimeout(timer);

                if (operation.cancelYield === settleYield) {
                    operation.cancelYield = null;
                }

                resolve();
            }
        });
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): Promise<void> {
        if (destroyPromise) return destroyPromise;

        destroyed = true;
        destroyPromise = Promise.resolve();

        settleDestruction(null);
        clearSearch();

        for (const operation of pendingOperations) clearOperation(operation);

        notifier.destroy();

        for (const cleanup of cleanups.splice(0)) callConsumer(cleanup, undefined);

        sourceCleanups.length = 0;

        boundSessions.clear();

        for (const session of sessions) {
            session.loadRevision++;
            session.loadOperation = null;
            session.loadPromise = null;
            session.loading = false;
            session.indexing = false;
            session.loadFailed = false;
            session.subscriptionFailed = false;

            clearIndex(session.source.id);

            if (session.source.type === "static") {
                session.source.items = [];
            }
        }

        for (const row of editDistanceRows) row.length = 0;

        composing = false;

        clearResults();

        lastState = getState();
        return destroyPromise;
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        clearQuery: clearQuery,
        clearFilters: clearFilters,
        collectResults: collectResults,
        loadMore: loadMore,
        destroy: destroy,
    };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && Object.prototype.toString.call(value) === "[object Object]";
}

function isScalar(value: unknown) {
    return value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value));
}

function isDateValue(value: unknown): value is string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\.\d{3}Z)?$/.test(value)) {
        return false;
    }

    const date = Date.parse(value);

    return Number.isFinite(date) && new Date(date).toISOString() === (value.length === 10 ? value + "T00:00:00.000Z" : value);
}

function isTextBoundary(text: string, offset: number) {
    return offset === 0 || offset === text.length || !(/[\uD800-\uDBFF]/.test(text[offset - 1]) && /[\uDC00-\uDFFF]/.test(text[offset]));
}

function createSourceSnapshot<T>(source: SearchSource<T>): SearchSource<T> {
    const identity = {
        id: source.id,
        label: source.label,
        weight: source.weight,
    };

    if (source.type === "static") {
        return {
            id: identity.id,
            label: identity.label,
            weight: identity.weight,
            type: "static",
            items: source.items.map(createItemSnapshot),
        };
    }

    if (source.type === "live") {
        const collectItems = source.collectItems;
        const subscribe = source.subscribe;

        const snapshot: SearchSource<T> = {
            id: identity.id,
            label: identity.label,
            weight: identity.weight,
            type: "live",
            collectItems: collectItems.bind(source),
        };

        if (subscribe) {
            snapshot.subscribe = subscribe.bind(source);
        }

        return snapshot;
    }

    return {
        id: identity.id,
        label: identity.label,
        weight: identity.weight,
        type: "remote",
        collectResults: source.collectResults.bind(source),
    };
}

function createFieldSnapshot(field: SearchConfigFields<unknown>["fields"][number]) {
    if (Object.hasOwn(field, "weight")) {
        return {
            name: field.name,
            weight: field.weight,
        };
    }

    return {
        name: field.name,
    };
}

function createItemSnapshot<T>(item: SearchItem<T>): SearchItem<T> {
    const snapshot: SearchItem<T> = {
        id: item.id,
        fields: createMergedProperties(item.fields),
        data: item.data,
    };

    if (item.attributes) {
        snapshot.attributes = Object.fromEntries(Object
            .entries(item.attributes)
            .map(function ([name, value]) {
                if (Array.isArray(value)) {
                    return [name, value.slice()];
                }

                return [name, value];
            }),
        );
    }

    return snapshot;
}

function createFilterSnapshot(filter: SearchFilter): SearchFilter {
    if (filter.operator === "equals") {
        return {
            field: filter.field,
            operator: filter.operator,
            value: filter.value,
        };
    }

    if (filter.operator === "includes") {
        return {
            field: filter.field,
            operator: filter.operator,
            values: filter.values.slice(),
            mode: filter.mode,
        };
    }

    if (filter.type === "number") {
        return {
            field: filter.field,
            operator: filter.operator,
            type: filter.type,
            min: filter.min,
            max: filter.max,
        };
    }

    return {
        field: filter.field,
        operator: filter.operator,
        type: filter.type,
        min: filter.min,
        max: filter.max,
    };
}

function createMatchSnapshot(match: SearchMatch): SearchMatch {
    return {
        field: match.field,
        ranges: match.ranges.map(function (range) { return [range[0], range[1]]; }),
    };
}

function createResultSnapshot<T>(result: SearchResult<T>): SearchResult<T> {
    return {
        item: createItemSnapshot(result.item),
        sourceId: result.sourceId,
        score: result.score,
        matches: result.matches.map(createMatchSnapshot),
    };
}

function isSameItem<T>(left: SearchItem<T>, right: SearchItem<T>) {
    return left.id === right.id && Object.is(left.data, right.data) && isSameRecord(left.fields, right.fields) && isSameRecord(left.attributes ?? {}, right.attributes ?? {});
}

function isSameRecord(left: Record<string, unknown>, right: Record<string, unknown>) {
    const names = Object.keys(left);

    return names.length === Object.keys(right).length && names.every(function (name) {
        if (!Object.hasOwn(right, name)) return false;

        const first = left[name];
        const second = right[name];

        return Array.isArray(first) && Array.isArray(second) ? first.length === second.length && first.every(function (value, index) { return value === second[index]; }) : first === second;
    });
}

function isSameState<T>(left: SearchState<T>, right: SearchState<T>) {
    if (left.results.length !== right.results.length || left.results.some(function (result, index) { return !Object.is(result.item.data, right.results[index].item.data); })) {
        return false;
    }

    return createStateFingerprint(left) === createStateFingerprint(right);
}

function createStateFingerprint<T>(state: SearchState<T>) {
    return JSON.stringify({
        config: state.config,
        status: state.status,
        query: state.query,
        filters: state.filters,
        waiting: state.waiting,
        indexing: state.indexing,
        searching: state.searching,
        loadingMore: state.loadingMore,
        sources: state.sources,
        resultCount: state.resultCount,
        totalCount: state.totalCount,
        hasResults: state.hasResults,
        isEmpty: state.isEmpty,
        hasMore: state.hasMore,
        hasSourceErrors: state.hasSourceErrors,
        results: state.results.map(function (result) {
            return ({
                sourceId: result.sourceId,
                score: result.score,
                matches: result.matches,
                item: {
                    id: result.item.id,
                    fields: result.item.fields,
                    attributes: result.item.attributes,
                },
            });
        }),
        groups: state.groups.map(function (group) {
            return ({
                sourceId: group.sourceId,
                sourceLabel: group.sourceLabel,
                ids: group.results.map(function (result) { return result.item.id; }),
            });
        }),
    });
}

function createNormalizedText(text: string, caseSensitive: boolean, diacriticSensitive: boolean): NormalizedText {
    const symbols: string[] = [];
    const offsets: number[] = [];
    const starts: number[] = [];
    const ends: number[] = [];
    let offset = 0;

    for (const cluster of text.matchAll(/[^\p{M}]\p{M}*|\p{M}+/gu)) {
        let normalized = cluster[0].normalize("NFD");

        if (!caseSensitive) {
            normalized = normalized
                .toLowerCase()
                .replace(/\u03c2/g, "\u03c3");
        }

        if (!diacriticSensitive) {
            normalized = normalized.replace(/\p{M}/gu, "");
        }

        for (const point of normalized) {
            offsets[offset] = symbols.length;

            symbols.push(point);
            starts.push(cluster.index);
            ends.push(cluster.index + cluster[0].length);

            offset += point.length;
        }
    }

    offsets[offset] = symbols.length;
    return {
        text: symbols.join(""),
        symbols: symbols,
        offsets: offsets,
        starts: starts,
        ends: ends,
    };
}

function createIndexedText(text: string, caseSensitive: boolean, diacriticSensitive: boolean): IndexedText {
    const normalized = createNormalizedText(text, caseSensitive, diacriticSensitive);
    const words: IndexedText["words"] = [];

    for (const word of normalized.text.matchAll(/[\p{L}\p{N}\p{M}_]+/gu)) {
        words.push({
            start: normalized.offsets[word.index],
            end: normalized.offsets[word.index + word[0].length],
        });
    }

    return {
        text: normalized.text,
        symbols: normalized.symbols,
        offsets: normalized.offsets,
        starts: normalized.starts,
        ends: normalized.ends,
        words: words,
    };
}

function isNormalizedBoundary(text: NormalizedText, offset: number) {
    return offset === 0 || offset === text.symbols.length || text.starts[offset] >= text.ends[offset - 1];
}

function createQueryToken(normalized: NormalizedText): QueryToken {
    const prefixLengths = new Array<number>(normalized.symbols.length).fill(0);
    let length = 0;

    for (let index = 1; index < normalized.symbols.length; index++) {
        while (length > 0 && normalized.symbols[index] !== normalized.symbols[length]) length = prefixLengths[length - 1];

        if (normalized.symbols[index] === normalized.symbols[length]) {
            length++;
        }

        prefixLengths[index] = length;
    }

    return {
        text: normalized.text,
        symbols: normalized.symbols,
        offsets: normalized.offsets,
        starts: normalized.starts,
        ends: normalized.ends,
        prefixLengths: prefixLengths,
    };
}

function* findFieldCandidates(field: IndexedText, token: QueryToken): Generator<FieldCandidate | null> {
    let length = 0;

    for (let index = 0; index < field.symbols.length; index++) {
        while (length > 0 && field.symbols[index] !== token.symbols[length]) length = token.prefixLengths[length - 1];

        if (field.symbols[index] === token.symbols[length]) {
            length++;
        }

        if (length === token.symbols.length) {
            const end = index + 1;
            const start = end - length;

            if (isNormalizedBoundary(field, start) && isNormalizedBoundary(field, end)) {
                const boundary = start === 0 || !/[\p{L}\p{N}\p{M}_]/u.test(field.symbols[start - 1]);

                const matchQuality = boundary ? 0.9 : 0.8;

                yield {
                    quality: start === 0 ? 0.95 : matchQuality,
                    start: start,
                    end: end,
                };
            }

            length = token.prefixLengths[length - 1];
        }

        // Carry prefix progress across scan checkpoints, including fields with no matches.
        if ((index + 1) % 4096 === 0) yield null;
    }
}

function resolvePrefixDistances(left: string[], right: string[], start: number, maxLength: number, limit: number, rows: EditDistanceRows) {
    const outside = limit + 1;
    let beforePrevious = rows[0];
    let previous = rows[1];
    let current = rows[2];

    for (let column = 0; column <= Math.min(maxLength, limit); column++) previous[column] = column;

    previous[limit + 1] = outside;

    for (let row = 1; row <= left.length; row++) {
        const first = Math.max(1, row - limit);
        const last = Math.min(maxLength, row + limit);

        current[0] = row <= limit ? row : outside;
        if (first > 1) current[first - 1] = outside;

        current[last + 1] = outside;

        // A path within the edit limit cannot leave this diagonal band. Reset its
        // edges because the three rows are reused across words and query lengths.
        for (let column = first; column <= last; column++) {
            current[column] = Math.min(previous[column] + 1, current[column - 1] + 1, previous[column - 1] + (left[row - 1] === right[start + column - 1] ? 0 : 1));

            if (row > 1 && column > 1 && left[row - 1] === right[start + column - 2] && left[row - 2] === right[start + column - 1]) {
                current[column] = Math.min(current[column], beforePrevious[column - 2] + 1);
            }
        }

        const reusable = beforePrevious;

        beforePrevious = previous;
        previous = current;
        current = reusable;
    }

    return previous;
}

function createMatches(evidence: FieldMatch[], merge: boolean): SearchMatch[] {
    const fields = new Map<string, Array<[number, number]>>();

    for (const match of evidence) {
        if (!fields.has(match.field)) {
            fields.set(match.field, []);
        }

        fields
            .get(match.field)!
            .push(match.range);
    }

    return [...fields].map(function ([field, candidates]) {
        const ranges: Array<[number, number]> = [];

        for (const range of candidates.sort(function (left, right) { return left[0] - right[0]; })) {
            const previous = ranges.at(-1);

            if (merge && previous && range[0] <= previous[1]) {
                previous[1] = Math.max(previous[1], range[1]);
            } else {
                ranges.push([range[0], range[1]]);
            }
        }

        return {
            field: field,
            ranges: ranges,
        };
    });
}

function validateQuery(value: unknown): asserts value is string {
    if (typeof value !== "string") {
        throw new TypeError(`createSearch: 'query' must be a string.`);
    }
}

function validateFilters(value: unknown): asserts value is SearchFilter[] {
    if (!Array.isArray(value)) {
        throw new TypeError(`createSearch: 'filters' must be an array.`);
    }

    for (const filter of value) {
        if (!isRecord(filter) || typeof filter.field !== "string" || !filter.field.trim()) {
            throw new TypeError(`createSearch: each filter requires a non-empty field.`);
        }

        if (filter.operator === "equals") {
            if (!isScalar(filter.value)) {
                throw new TypeError(`createSearch: an equals filter requires a string, finite number, boolean, or null value.`);
            }

            continue;
        }

        if (filter.operator === "includes") {
            if (!Array.isArray(filter.values) || filter.values.length === 0 || !filter.values.every(function (value) { return typeof value === "string"; }) || (filter.mode !== "any" && filter.mode !== "all")) {
                throw new TypeError(`createSearch: an includes filter requires non-empty string values and mode 'any' or 'all'.`);
            }

            continue;
        }

        if (filter.operator !== "range" || (filter.type !== "number" && filter.type !== "date")) {
            throw new TypeError(`createSearch: a filter operator must be 'equals', 'includes', or a typed 'range'.`);
        }

        if (filter.min === undefined && filter.max === undefined) {
            throw new TypeError(`createSearch: a range filter requires at least one bound.`);
        }

        for (const bound of [filter.min, filter.max]) {
            if (bound === undefined) continue;

            if (filter.type === "number" ? typeof bound !== "number" || !Number.isFinite(bound) : !isDateValue(bound)) {
                throw new TypeError(`createSearch: range bounds must be finite numbers or valid ISO dates matching the range type.`);
            }
        }

        const minimum = filter.type === "date" ? Date.parse(filter.min as string) : filter.min;
        const maximum = filter.type === "date" ? Date.parse(filter.max as string) : filter.max;

        if (filter.min !== undefined && filter.max !== undefined && minimum! > maximum!) {
            throw new TypeError(`createSearch: a range minimum cannot exceed its maximum.`);
        }
    }
}

function validateSourceItems<T>(value: unknown): asserts value is SearchItem<T>[] {
    if (!Array.isArray(value)) {
        throw new TypeError(`createSearch: source items must be an array.`);
    }

    const ids = new Set<string>();

    for (const item of value) {
        if (!isRecord(item) || typeof item.id !== "string" || !item.id.trim() || !isRecord(item.fields) || !Object
            .values(item.fields)
            .every(function (value) { return typeof value === "string"; }) || !Object.hasOwn(item, "data")) {
            throw new TypeError(`createSearch: each item requires a non-empty id, string fields, and data.`);
        }

        if (item.attributes !== undefined && (!isRecord(item.attributes) || !Object
            .values(item.attributes)
            .every(function (value) { return isScalar(value) || (Array.isArray(value) && value.every(function (entry) { return typeof entry === "string"; })); }))) {
            throw new TypeError(`createSearch: item attributes must contain scalars or string arrays.`);
        }

        if (ids.has(item.id)) {
            throw new TypeError(`createSearch: item ids must be unique within a source.`);
        }

        ids.add(item.id);
    }
}

function validateSearchFields(fields: SearchConfigFields<unknown>["fields"]) {
    for (const field of fields) {
        if (!isRecord(field) || typeof field.name !== "string" || !field.name.trim() || (field.weight !== undefined && (typeof field.weight !== "number" || !Number.isFinite(field.weight) || field.weight <= 0))) {
            throw new TypeError(`createSearch: each field requires a non-empty name and an optional positive finite weight.`);
        }
    }

    if (new Set(fields.map(function (field) { return field.name; })).size !== fields.length) {
        throw new TypeError(`fields must have unique names.`);
    }
}

function validateSearchSources<T>(sources: SearchSource<T>[]) {
    for (const source of sources) {
        if (!isRecord(source) || typeof source.id !== "string" || !source.id.trim() || typeof source.label !== "string" || !source.label.trim() || !["static", "live", "remote"].includes(source.type) || (source.weight !== undefined && (!Number.isFinite(source.weight) || source.weight <= 0))) {
            throw new TypeError(`createSearch: each source requires a non-empty id, label, valid type, and optional positive finite weight.`);
        }

        if (source.type === "static") {
            validateSourceItems(source.items);
        }

        if (source.type === "live" && (typeof source.collectItems !== "function" || (source.subscribe !== undefined && typeof source.subscribe !== "function"))) {
            throw new TypeError(`createSearch: a live source requires collectItems and an optional subscribe function.`);
        }

        if (source.type === "remote" && typeof source.collectResults !== "function") {
            throw new TypeError(`createSearch: a remote source requires a collectResults function.`);
        }

        if ((source.type !== "static" && "items" in source) || (source.type !== "live" && ("collectItems" in source || "subscribe" in source)) || (source.type !== "remote" && "collectResults" in source)) {
            throw new TypeError(`createSearch: a source must define only the collection callbacks or items belonging to its type.`);
        }
    }

    if (new Set(sources.map(function (source) { return source.id; })).size !== sources.length) {
        throw new TypeError(`sources must have unique ids.`);
    }
}

function createSessionSnapshot<T>(source: SearchSource<T>, order: number): SourceSession<T> {
    const definition = createSourceSnapshot(source);

    return {
        source: definition,
        order: order,
        weight: definition.weight ?? 1,
        index: new Map(),
        indexUsed: false,
        loaded: definition.type === "remote",
        loading: false,
        indexing: false,
        loadFailed: false,
        searchFailed: false,
        subscriptionFailed: false,
        loadRevision: 0,
        loadOperation: null,
        loadPromise: null,
        operation: null,
        searching: false,
        loadingMore: false,
        succeeded: false,
        results: [],
        localResults: null,
        nextCursor: null,
        totalCount: null,
        consumedCursors: new Set(),
    };
}

const configurationLayout = {
    sources: {
        path: ["sources"],
    },
    fields: {
        path: ["fields"],
    },
    query: {
        path: ["query"],
    },
    filters: {
        path: ["filters"],
    },
    matchMode: {
        path: ["matching", "mode"],
    },
    resultOrder: {
        path: ["results", "order"],
    },
    caseSensitiveEnabled: {
        path: ["matching", "caseSensitive", "enabled"],
    },
    diacriticSensitiveEnabled: {
        path: ["matching", "diacriticSensitive", "enabled"],
    },
    minQueryLength: {
        path: ["matching", "minQueryLength"],
    },
    debounceMs: {
        path: ["scheduling", "debounceMs"],
    },
    batchSize: {
        path: ["results", "batchSize"],
    },
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;

function getIdOrder(left: string, right: string): number {
    if (left === right) return 0;

    return left < right ? -1 : 1;
}
