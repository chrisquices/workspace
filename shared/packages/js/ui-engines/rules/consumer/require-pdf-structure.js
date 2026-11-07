import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/pdf',
    factoryName: 'createPdf',
    configOrder: [
        'source',
        'page',
        {viewport: ['element', 'fit', 'rotation', {zoom: ['value', 'min', 'max', 'step']}, {rendering: ['pixelRatio', 'maxCanvasPixels']}]},
        {shortcuts: ['enabled']},
        {request: ['password', 'httpHeaders', 'withCredentials']},
        {events: ['onChange', 'onError']},
    ],
});
