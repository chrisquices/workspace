import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/droppable',
    factoryName: 'createDroppable',
    configOrder: [
        'getPayload',
        'canDrop',
        {drag: ['threshold', 'suppressClick', 'autoScroll']},
        {events: ['onChange', 'onError', 'onDrop']},
    ],
});
