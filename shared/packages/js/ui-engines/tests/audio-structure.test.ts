import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-audio-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createAudio} from 'workspace-packages/ui-engines/audio';";

function createCode(config: string) {
    return `${imports}\ncreateAudio({element: audioElement.value, config: {${config}}});`;
}

tester.run('require-audio-structure', rule, {
    valid: [
        createCode(''),
        createCode(`audioId: 'episode',
    playerContainer: container,
    sources: [{ src: '/episode.mp3', type: 'audio/mpeg' }],
    playback: {
        volume: 0.8,
        muted: false,
        rate: 1,
        autoplay: {
            enabled: false
        },
        loop: {
            enabled: false
        }
    },
    shortcuts: {
        enabled: true,
        seekStep: 5,
        volumeStep: 0.05
    },
    mediaSession: { title: 'Episode', artist: 'Artist', album: 'Album', artwork: [{ src: '/cover.png', sizes: '64x64', type: 'image/png' }] },
    pitch: {
        enabled: true,
        semitones: 0
    },
    watchProgress: {
        enabled: true,
        saveInterval: 1000
    },
    persistSettings: {
        enabled: true
    },
    events: {
        onChange(state) { showState(state); },
        onError(error) { showError(error); }
    }`),
    ],
    invalid: [
        {code: createCode('onChange() {}, onError() {}'), errors: [{messageId: 'unlisted', data: {name: 'onChange', path: 'config'}}, {messageId: 'unlisted', data: {name: 'onError', path: 'config'}}], output: null},
        {
            code: createCode('events: {onError(error) {}, onChange(state) {}}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode('events: {onChange(state) {}, onError(error) {}}'),
        },
        {
            code: createCode("sources: [{type: 'audio/mpeg', src: '/episode.mp3'}]"),
            errors: [{messageId: 'order', data: {expected: 'src', actual: 'type', path: 'config.sources[0]'}}],
            output: createCode("sources: [{src: '/episode.mp3', type: 'audio/mpeg'}]"),
        },
        {
            code: createCode('autoplay: true, loop: false, keyboardShortcuts: true, pitchShift: true, watchProgressEnabled: true, persistSettingsEnabled: true'),
            errors: ['autoplay', 'loop', 'keyboardShortcuts', 'pitchShift', 'watchProgressEnabled', 'persistSettingsEnabled'].map(function (name) {
                return {messageId: 'unlisted', data: {name, path: 'config'}};
            }),
            output: null,
        },
    ],
});
