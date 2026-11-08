import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/selection',
    factoryName: 'createSelection',
    configOrder: [
        {items: ['count', 'getItemKey', 'selector', 'getItemIndex', 'calculateColumnCount']},
        'mode',
        {shortcuts: ['enabled', {page: ['enabled', 'defaultTarget']}]},
        {click: ['toggleWhenSelected', 'clearOnEmpty']},
        {marquee: ['enabled', 'collectIndicesInRect']},
        {events: ['onChange', 'onError', 'onItemClick', 'onEnter', 'onFocusRequest']},
    ],
});
