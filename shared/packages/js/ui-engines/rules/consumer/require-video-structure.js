import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/video',
    factoryName: 'createVideo',
    configOrder: [
        'videoId',
        'playerContainer',
        {
            sources: [
                'src',
                'type',
            ],
        },
        'volume',
        'muted',
        'playbackRate',
        'autoplayEnabled',
        'autoplayMutedEnabled',
        'loopEnabled',
        'poster',
        'thumbnails',
        'thumbnailScale',
        {
            captions: [
                'src',
                'language',
                'label',
                'kind',
                'default',
            ],
        },
        {
            caption: [
                'src',
                'language',
                'label',
                'kind',
                'default',
                'active',
                'readyState',
            ],
        },
        'keyboardShortcutsEnabled',
        'keyboardSeekStep',
        'keyboardVolumeStep',
        'touchGesturesEnabled',
        {
            mediaSession: [
                'title',
                'artist',
                'album',
                {
                    artwork: [
                        'src',
                        'sizes',
                        'type',
                    ],
                },
            ],
        },
        'watchProgressEnabled',
        'watchProgressSaveInterval',
        'persistSettingsEnabled',
        'onSingleClick',
        'onDoubleClick',
        'onSingleTap',
        'onDoubleTap',
        'onChange',
        'onError',
    ],
});
