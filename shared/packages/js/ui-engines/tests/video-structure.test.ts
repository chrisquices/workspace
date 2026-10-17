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
        createCode(`
            videoId: 'episode',
            playerContainer: container,
            sources: [{src: '/episode.mp4', type: 'video/mp4'}],
            volume: 0.8,
            muted: false,
            playbackRate: 1,
            autoplayEnabled: false,
            autoplayMutedEnabled: false,
            loopEnabled: false,
            poster: '/cover.png',
            thumbnails: '/previews.vtt',
            thumbnailScale: 1,
            captions: [{src: '/en.vtt', language: 'en', label: 'English', kind: 'subtitles', default: true}],
            caption: null,
            keyboardShortcutsEnabled: true,
            keyboardSeekStep: 5,
            keyboardVolumeStep: 0.05,
            touchGesturesEnabled: true,
            mediaSession: {title: 'Episode', artist: 'Artist', album: 'Album', artwork: [{src: '/cover.png', sizes: '64x64', type: 'image/png'}]},
            watchProgressEnabled: true,
            watchProgressSaveInterval: 1000,
            persistSettingsEnabled: true,
            onSingleClick(tap) {},
            onDoubleClick(tap) {},
            onSingleTap(tap) {},
            onDoubleTap(tap) {},
            onChange(state) {},
            onError(error) {},
        `),
    ],
    invalid: [
        {
            code: createCode('onError(error) {}, onChange(state) {}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config'}}],
            output: createCode('onChange(state) {}, onError(error) {}'),
        },
        {
            code: createCode("captions: [{label: 'English', src: '/en.vtt', language: 'en'}]"),
            errors: [{messageId: 'order', data: {expected: 'src', actual: 'label', path: 'config.captions[0]'}}],
            output: createCode("captions: [{src: '/en.vtt', language: 'en', label: 'English'}]"),
        },
        {
            code: createCode('autoplay: true, autoplayMuted: true, loop: false, keyboardShortcuts: true, touchGestures: true, watchProgress: true, persistSettings: true'),
            errors: ['autoplay', 'autoplayMuted', 'loop', 'keyboardShortcuts', 'touchGestures', 'watchProgress', 'persistSettings'].map(function (name) {
                return {messageId: 'unlisted', data: {name, path: 'config'}};
            }),
            output: null,
        },
    ],
});
