import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/canvas',
    factoryName: 'createCanvas',
    configOrder: [
        {
            document: [
                'version',
                'background',
                'shapes'
            ]
        },
        {
            camera: [
                'x',
                'y',
                'zoom'
            ]
        },
        'tool',
        'readOnly',
        'overlapEnabled',
        'labelsEnabled',
        'groupLabelsEnabled',
        {
            style: [
                'stroke',
                'fill',
                'strokeWidth',
                'dash',
                'fontFamily',
                'fontSize',
                'fontWeight',
                'textAlign',
                'lineHeight'
            ]
        },
        {shapeStates: ['hoverFill', 'selectedFill', 'selectedPulse']},
        {overlays: ['color', 'handleFill', 'marqueeFill', 'snapGuide']},
        'minZoom',
        'maxZoom',
        'zoomStep',
        'wheelMode',
        'wheelZoomEnabled',
        'dragPanEnabled',
        'pinchZoomEnabled',
        'keyboardShortcutsEnabled',
        'gridEnabled',
        'gridSize',
        'gridColor',
        {measurement: ['system', 'baseUnit', 'unitsPerGridSpace', 'display', 'labels', 'connectorColor']},
        'snappingEnabled',
        'snapDistance',
        'historyLimit',
        'maxShapes',
        'maxPointsPerShape',
        'maxTextLength',
        'pixelRatio',
        {
            shapeDefinitions: [
                'type',
                'render',
                'hitTest',
                'validate'
            ]
        },
        'onShapeDoubleClick',
        'onLabelDoubleClick',
        'onGroupLabelDoubleClick',
        'onLockDoubleClick',
        'onChange',
        'onError',
    ]
});
