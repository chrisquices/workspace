import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/selection',
    factoryName: 'createSelection',
    configOrder: [
        'count',
        'getItemKey',
        'mode',
        'keyboardShortcutsEnabled',
        'pageShortcutsEnabled',
        'defaultShortcutTarget',
        'toggleOnClickWhenSelected',
        'calculateColumnCount',
        'marqueeEnabled',
        'collectIndicesInRect',
        'itemSelector',
        'onEnter',
        'onFocusRequest',
        'onChange',
        'onError',
    ],
});
