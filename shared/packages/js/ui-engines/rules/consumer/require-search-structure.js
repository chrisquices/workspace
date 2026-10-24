import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/search',
    factoryName: 'createSearch',
    configOrder: [
        {
            sources: [
                'id',
                'label',
                'weight',
                'type',
                'items',
                'collectItems',
                'subscribe',
                'collectResults',
            ],
        },
        {
            fields: [
                'name',
                'weight',
            ],
        },
        'query',
        'filters',
        'matchMode',
        'resultOrder',
        'caseSensitiveEnabled',
        'diacriticSensitiveEnabled',
        'minQueryLength',
        'debounceMs',
        'batchSize',
        'onChange',
        'onError',
    ],
});
