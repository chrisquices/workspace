import createEngineStructureRule from '#eslint/rules/provider/ui-engines/shared/create-engine-structure-rule.js';

export default createEngineStructureRule({
    moduleName: 'workspace-packages/ui-engines/audio',
    factoryName: 'createAudio',
    configOrder: [
        'audioId',
        'playerContainer',
        {sources: ['src', 'type']},
        {playback: ['volume', 'muted', 'rate', {autoplay: ['enabled']}, {loop: ['enabled']}]},
        {shortcuts: ['enabled', 'seekStep', 'volumeStep']},
        {mediaSession: ['title', 'artist', 'album', {artwork: ['src', 'sizes', 'type']}]},
        {pitch: ['enabled', 'semitones']},
        {watchProgress: ['enabled', 'saveInterval']},
        {persistSettings: ['enabled']},
        {events: ['onChange', 'onError']},
    ],
});
