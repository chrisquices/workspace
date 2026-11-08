import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/droppable',
    factoryName: 'createDroppable',
    configOrder: [
        'getPayload',
        'canDrop',
        {drag: ['threshold']},
        {events: ['onChange', 'onError', 'onDrop']},
    ],
});
