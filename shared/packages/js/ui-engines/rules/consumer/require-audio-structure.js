import createEngineStructureRule from '../shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/audio',
    factoryName: 'createAudio',
    configOrder: [
        'audioId',
        'playerContainer',
        {
            sources: [
                'src',
                'type',
            ],
        },
        'autoplay',
        'loop',
        'keyboardShortcuts',
        'keyboardSeekStep',
        'keyboardVolumeStep',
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
        'pitchShift',
        'watchProgress',
        'watchProgressSaveInterval',
        'persistSettings',
        'onError',
        'onChange',
    ],
});
