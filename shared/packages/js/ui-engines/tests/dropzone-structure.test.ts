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
    valid: [createCode(''), createCode("accept: ['.png'], exclude: ['.tmp'], minSize: 1, maxSize: 1000, maxFiles: 5, maxTotalSize: 5000, multipleEnabled: true, openOnClickEnabled: true, disabled: false, dedupeEnabled: true, videoPreviewEnabled: true, imageThumbnailsEnabled: true, videoThumbnailsEnabled: true, audioThumbnailsEnabled: true, onChange(state) {}, onError(error) {}")],
    invalid: [
        {
            code: createCode('onError(error) {}, onChange(state) {}'),
            errors: [{messageId: 'order', data: {expected: 'onChange', actual: 'onError', path: 'config'}}],
            output: createCode('onChange(state) {}, onError(error) {}'),
        },
        {
            code: createCode("multiple: true"),
            errors: [{messageId: 'unlisted', data: {name: 'multiple', path: 'config'}}],
            output: null,
        },
    ],
});
