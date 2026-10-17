import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/virtualize',
    factoryName: 'createVirtualizer',
    configOrder: [
        'count',
        'getItemKey',
        'strategy',
        'threshold',
        'scrollElement',
        'overscan',
        'onChange',
        'onError',
    ],
});
