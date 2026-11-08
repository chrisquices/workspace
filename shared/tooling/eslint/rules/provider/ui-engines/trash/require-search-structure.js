import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/search',
    factoryName: 'createSearch',
    configOrder: [
        {sources: ['id', 'label', 'weight', 'type', 'items', 'collectItems', 'subscribe', 'collectResults']},
        {fields: ['name', 'weight']},
        'query',
        'filters',
        {matching: ['mode', {caseSensitive: ['enabled']}, {diacriticSensitive: ['enabled']}, 'minQueryLength']},
        {results: ['order', 'batchSize']},
        {scheduling: ['debounceMs']},
        {events: ['onChange', 'onError']},
    ],
});
