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
        'volume',
        'muted',
        'playbackRate',
        'autoplayEnabled',
        'loopEnabled',
        'keyboardShortcutsEnabled',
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
        'pitchShiftEnabled',
        'pitchSemitones',
        'watchProgressEnabled',
        'watchProgressSaveInterval',
        'persistSettingsEnabled',
        'onChange',
        'onError',
    ],
});
