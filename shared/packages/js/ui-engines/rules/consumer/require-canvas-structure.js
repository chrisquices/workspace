import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/canvas',
    factoryName: 'createCanvas',
    configOrder: [
        'readOnly',
        {document: ['version', 'background', 'shapes', 'groups']},
        {viewport: [
            {camera: ['x', 'y', 'zoom']},
            {wheel: ['mode']},
            {zoom: ['enabled', 'min', 'max', 'step', {pinch: ['enabled']}]},
            {pan: ['enabled', {dragPan: ['enabled']}]},
            {rendering: ['pixelRatio']},
        ]},
        {tools: [
            'activeTool', {select: ['enabled']}, {hand: ['enabled']}, {draw: ['enabled']},
            {eraser: ['enabled']}, {rectangle: ['enabled']}, {ellipse: ['enabled']},
            {diamond: ['enabled']}, {triangle: ['enabled']}, {line: ['enabled']},
            {arrow: ['enabled']}, {text: ['enabled']}, {note: ['enabled']},
        ]},
        {grid: ['enabled', 'size', 'color', {snapping: ['enabled']}]},
        {alignment: [{snapping: ['enabled', 'distance', 'guide']}]},
        {selection: ['outline', 'handle', 'marquee']},
        {shapes: [
            {overlap: ['enabled']}, {label: ['enabled']}, {groupLabel: ['enabled']},
            {stroke: ['color', 'width', 'dash']}, 'fill',
            {hover: ['fill', 'pulsate']}, {selected: ['fill', 'pulsate']},
            {text: ['fontFamily', 'fontSize', 'fontWeight', 'align', 'lineHeight']},
        ]},
        {measurements: ['enabled', 'system', 'baseUnit', 'unitsPerGridSpace', 'display', 'connector']},
        {shortcuts: ['enabled']},
        {history: ['enabled', 'limit']},
        {limits: ['maxShapes', 'maxPointsPerShape', 'maxTextLength']},
        {events: ['onChange', 'onError', 'onShapeDoubleClick', 'onLabelDoubleClick', 'onGroupLabelDoubleClick', 'onLockDoubleClick']},
    ],
});
