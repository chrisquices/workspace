import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/draggable',
    factoryName: 'createDraggable',
    configOrder: [
        {
            position: [
                'x',
                'y',
            ],
        },
        {
            size: [
                'width',
                'height',
            ],
        },
        'handle',
        'axis',
        {
            bounds: [
                'top',
                'left',
                'right',
                'bottom',
            ],
        },
        'threshold',
        'disabled',
        'resizeEnabled',
        'resizeHandles',
        'minWidth',
        'minHeight',
        'maxWidth',
        'maxHeight',
        'aspectRatio',
        'resizeEdgeSize',
        'onChange',
        'onError',
    ],
});
