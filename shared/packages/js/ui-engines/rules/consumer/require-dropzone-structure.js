import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/dropzone',
    factoryName: 'createDropzone',
    configOrder: [
        'accept',
        'exclude',
        'minSize',
        'maxSize',
        'maxFiles',
        'maxTotalSize',
        'multipleEnabled',
        'openOnClickEnabled',
        'disabled',
        'dedupeEnabled',
        'videoPreviewEnabled',
        'imageThumbnailsEnabled',
        'videoThumbnailsEnabled',
        'audioThumbnailsEnabled',
        'onChange',
        'onError',
    ],
});
