import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/virtualize',
    factoryName: 'createVirtualizer',
    configOrder: [
        {items: ['data', 'count', 'getItemKey']},
        {layout: ['strategy', 'threshold']},
        {viewport: ['scrollElement', 'overscan']},
        {events: ['onChange', 'onError']},
    ],
});
