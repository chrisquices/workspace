import {describe, test} from 'node:test';
import {RuleTester} from 'eslint';
import parser from '@typescript-eslint/parser';
import rule from '../rules/consumer/require-dropzone-structure.js';

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});
const imports = "import {createDropzone} from 'workspace-packages/ui-engines/dropzone';";
function createCode(config: string) {
    return imports + '\ncreateDropzone({element: element.value, config: {' + config + '}});';
}

tester.run('require-dropzone-structure', rule, {
    valid: [createCode(''), createCode(`enabled: true,
    files: {
        accept: ['.png'], exclude: ['.tmp'],
        limits: {
            minSize: 1, maxSize: 1000, maxFiles: 5, maxTotalSize: 5000
        },
        multiple: {
            enabled: true
        },
        dedupe: {
            enabled: true
        }
    },
    picker: {
        openOnClick: {
            enabled: true
        }
    },
    previews: {
        video: {
            enabled: true
        }
    },
    thumbnails: {
        image: {
            enabled: true
        },
        video: {
            enabled: true
        },
        audio: {
            enabled: true
        }
    },
    events: {
        onChange(state) { }, onError(error) { }
    }`)],
    invalid: [
        {code: createCode('onChange() {}, onError() {}'), errors: [{messageId: 'unlisted', data: {name: 'onChange', path: 'config'}}, {messageId: 'unlisted', data: {name: 'onError', path: 'config'}}], output: null},
        {
            code: createCode('events: {onError(error) {}, onChange(state) {}}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config.events'}}],
            output: createCode('events: {onChange(state) {}, onError(error) {}}'),
        },
        {
            code: createCode("multiple: true"),
            errors: [{messageId: 'unlisted', data: {name: 'multiple', path: 'config'}}],
            output: null,
        },
    ],
});
