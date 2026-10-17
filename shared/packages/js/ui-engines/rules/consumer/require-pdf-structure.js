import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/pdf',
    factoryName: 'createPdf',
    configOrder: [
        'source',
        'page',
        'zoom',
        'minZoom',
        'maxZoom',
        'zoomStep',
        'rotation',
        'fit',
        'viewport',
        'keyboardShortcutsEnabled',
        'password',
        'httpHeaders',
        'withCredentials',
        'pixelRatio',
        'maxCanvasPixels',
        'onChange',
        'onError',
    ],
});
