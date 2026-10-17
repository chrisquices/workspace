import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/image',
    factoryName: 'createImage',
    configOrder: [
        'viewport',
        'src',
        'canvasWidth',
        'canvasHeight',
        'canvasBackgroundColor',
        'fitMode',
        'zoom',
        {
            pan: [
                'x',
                'y',
            ],
        },
        'rotation',
        'flipHorizontalEnabled',
        'flipVerticalEnabled',
        'minZoom',
        'maxZoom',
        'zoomStep',
        'panBounds',
        'rotationStep',
        'wheelZoomEnabled',
        'dragPanEnabled',
        'pinchZoomEnabled',
        'doubleClickZoomEnabled',
        'keyboardShortcutsEnabled',
        'onChange',
        'onError',
    ],
});
