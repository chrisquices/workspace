import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/draggable',
    factoryName: 'createDraggable',
    configOrder: [
        'enabled',
        {position: ['x', 'y']},
        {size: ['width', 'height']},
        {drag: ['handle', 'axis', {bounds: ['top', 'left', 'right', 'bottom']}, 'threshold']},
        {resize: ['enabled', 'handles', {limits: ['minWidth', 'minHeight', 'maxWidth', 'maxHeight']}, 'aspectRatio', 'edgeSize']},
        {events: ['onChange', 'onError']},
    ],
});
