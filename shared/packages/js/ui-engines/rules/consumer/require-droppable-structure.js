import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/droppable',
    factoryName: 'createDroppable',
    configOrder: [
        'getPayload',
        'canDrop',
        'dragThreshold',
        'onDrop',
        'onChange',
        'onError',
    ],
});
