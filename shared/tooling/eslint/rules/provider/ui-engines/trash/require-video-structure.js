import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/video',
    factoryName: 'createVideo',
    configOrder: [
        'videoId',
        'playerContainer',
        {sources: ['src', 'type']},
        {playback: ['volume', 'muted', 'rate', {autoplay: ['enabled', 'muted']}, {loop: ['enabled']}]},
        'poster',
        {thumbnails: ['src', 'scale']},
        {captions: ['src', 'language', 'label', 'kind', 'default']},
        {caption: ['src', 'language', 'label', 'kind', 'default', 'active', 'readyState']},
        {shortcuts: ['enabled', 'seekStep', 'volumeStep']},
        {touchGestures: ['enabled']},
        {mediaSession: ['title', 'artist', 'album', {artwork: ['src', 'sizes', 'type']}]},
        {watchProgress: ['enabled', 'saveInterval']},
        {persistSettings: ['enabled']},
        {events: ['onChange', 'onError', 'onSingleClick', 'onDoubleClick', 'onSingleTap', 'onDoubleTap']},
    ],
});
