import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/dropzone',
    factoryName: 'createDropzone',
    configOrder: [
        'enabled',
        {files: ['accept', 'exclude', {limits: ['minSize', 'maxSize', 'maxFiles', 'maxTotalSize']}, {multiple: ['enabled']}, {dedupe: ['enabled']}]},
        {picker: [{openOnClick: ['enabled']}]},
        {previews: [{video: ['enabled']}]},
        {thumbnails: [{image: ['enabled']}, {video: ['enabled']}, {audio: ['enabled']}]},
        {events: ['onChange', 'onError']},
    ],
});
