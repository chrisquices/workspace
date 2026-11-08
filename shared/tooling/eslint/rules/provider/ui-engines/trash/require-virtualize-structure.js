import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/virtualize',
    factoryName: 'createVirtualizer',
    configOrder: [
        {items: ['count', 'getItemKey']},
        {layout: ['strategy', 'threshold']},
        {viewport: ['scrollElement', 'overscan']},
        {events: ['onChange', 'onError']},
    ],
});
