import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/image',
    factoryName: 'createImage',
    configOrder: [
        'src',
        {document: ['width', 'height', 'background']},
        {viewport: [
            'element', 'fit',
            {zoom: ['value', 'min', 'max', 'step', {wheel: ['enabled']}, {pinch: ['enabled']}, {doubleClick: ['enabled']}]},
            {pan: [{offset: ['x', 'y']}, 'bounds', {dragPan: ['enabled']}]},
            {rotation: ['value', 'step']},
            {flip: [{horizontal: ['enabled']}, {vertical: ['enabled']}]},
        ]},
        {shortcuts: ['enabled']},
        {events: ['onChange', 'onError']},
    ],
});
