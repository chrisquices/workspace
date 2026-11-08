import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-video-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createVideo} from 'workspace-packages/ui-engines/video';";

function createCode(config: string) {
    return `${imports}\ncreateVideo({element: videoElement.value, config: {${config}}});`;
}

tester.run('require-video-structure', rule, {
    valid: [
        createCode(''),
        createCode(`videoId: 'episode',
    playerContainer: container,
    sources: [{ src: '/episode.mp4', type: 'video/mp4' }],
    playback: {
        volume: 0.8,
        muted: false,
        rate: 1,
        autoplay: {
            enabled: false,
            muted: false
        },
        loop: {
            enabled: false
        }
    },
    poster: '/cover.png',
    thumbnails: {
        src: '/previews.vtt',
        scale: 1
    },
    captions: [{ src: '/en.vtt', language: 'en', label: 'English', kind: 'subtitles', default: true }],
    caption: null,
    shortcuts: {
        enabled: true,
        seekStep: 5,
        volumeStep: 0.05
    },
    touchGestures: {
        enabled: true
    },
    mediaSession: { title: 'Episode', artist: 'Artist', album: 'Album', artwork: [{ src: '/cover.png', sizes: '64x64', type: 'image/png' }] },
    watchProgress: {
        enabled: true,
        saveInterval: 1000
    },
    persistSettings: {
        enabled: true
    },
    events: {
        onChange(state) { },
        onError(error) { },
        onSingleClick(tap) { },
        onDoubleClick(tap) { },
        onSingleTap(tap) { },
        onDoubleTap(tap) { }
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
            code: createCode("captions: [{label: 'English', src: '/en.vtt', language: 'en'}]"),
            errors: [{messageId: 'order', data: {expected: 'src', actual: 'label', path: 'config.captions[0]'}}],
            output: createCode("captions: [{src: '/en.vtt', language: 'en', label: 'English'}]"),
        },
        {
            code: createCode('autoplay: true, autoplayMuted: true, loop: false, keyboardShortcuts: true, touchGesturesEnabled: true, watchProgressEnabled: true, persistSettingsEnabled: true'),
            errors: ['autoplay', 'autoplayMuted', 'loop', 'keyboardShortcuts', 'touchGesturesEnabled', 'watchProgressEnabled', 'persistSettingsEnabled'].map(function (name) {
                return {messageId: 'unlisted', data: {name, path: 'config'}};
            }),
            output: null,
        },
    ],
});
