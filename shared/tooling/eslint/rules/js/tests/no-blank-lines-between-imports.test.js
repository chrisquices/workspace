import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import rule from '../no-blank-lines-between-imports.js';
import requireBlankLineAboveComments from '../require-blank-line-above-comments.js';

const projectRequire = createRequire(new URL('../../../../../packages/js/package.json', import.meta.url));
const {ESLint, Linter, RuleTester} = projectRequire('eslint');
const parser = projectRequire('@typescript-eslint/parser');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({languageOptions: {parser}});

tester.run('no-blank-lines-between-imports', rule, {
    valid: [
        "import first from 'first';\nimport second from 'second';",
        "import 'first';\nimport type {Second} from 'second';",
        "import 'first';\n\nconst value = 1;\n\nimport 'second';",
        "import 'first';\n\n// Second group.\nimport 'second';",
        "import 'first'; // Keep the comment.\nimport 'second';",
        "import {\n\n    first,\n} from 'first';\nimport 'second';",
        "import('first');\n\nimport('second');",
        "const first = require('first');\n\nconst second = require('second');",
    ],
    invalid: [
        {
            code: "import 'first';\n\nimport 'second';",
            output: "import 'first';\nimport 'second';",
            errors: [{messageId: 'spacing', line: 3}],
        },
        {
            code: "import first from 'first'\n\n\nimport second from 'second'",
            output: "import first from 'first'\nimport second from 'second'",
            errors: [{messageId: 'spacing'}],
        },
        {
            code: "import 'first';\r\n\t\r\n  \r\nimport type {Second} from 'second';",
            output: "import 'first';\r\nimport type {Second} from 'second';",
            errors: [{messageId: 'spacing'}],
        },
        {
            code: "import 'first';\n  \n    import 'second';",
            output: "import 'first';\n    import 'second';",
            errors: [{messageId: 'spacing'}],
        },
        {
            code: "import {\n    first,\n} from 'first';\n\nimport second from 'second';",
            output: "import {\n    first,\n} from 'first';\nimport second from 'second';",
            errors: [{messageId: 'spacing'}],
        },
        {
            code: "import first = require('first');\n\nimport 'second';",
            output: "import first = require('first');\nimport 'second';",
            errors: [{messageId: 'spacing'}],
        },
        {
            code: "import 'first';\n\nimport 'second';\n\nimport 'third';",
            output: "import 'first';\nimport 'second';\nimport 'third';",
            errors: [{messageId: 'spacing'}, {messageId: 'spacing'}],
        },
        ...['\r', '\u2028', '\u2029'].map(newline => ({
            code: `import 'first';${newline}${newline}import 'second';`,
            output: `import 'first';${newline}import 'second';`,
            errors: [{messageId: 'spacing'}],
        })),
    ],
});

test('fixes preserve comments and agree with comment spacing on repeated runs', function () {
    const linter = new Linter();
    const config = [{
        plugins: {local: {rules: {imports: rule, comments: requireBlankLineAboveComments}}},
        rules: {'local/imports': 'error', 'local/comments': 'error'},
    }];
    const code = "import 'first';\n\nimport 'second';\n// Third group.\nimport 'third';";

    const result = linter.verifyAndFix(code, config);

    assert.equal(result.output, "import 'first';\nimport 'second';\n\n// Third group.\nimport 'third';");
    assert.deepEqual(result.messages, []);
    assert.equal(linter.verifyAndFix(result.output, config).fixed, false);
});

test('package configuration enables the general rule for engines and shared helpers', async function () {
    const eslint = new ESLint({
        cwd: fileURLToPath(new URL('../../../../../packages/js/', import.meta.url)),
        overrideConfigFile: fileURLToPath(new URL('../../../packages.config.js', import.meta.url)),
    });

    for (const filePath of ['ui-engines/src/pdf/index.ts', 'ui-engines/src/shared/core.ts']) {
        const config = await eslint.calculateConfigForFile(filePath);

        assert.equal(config.rules['strata/no-blank-lines-between-imports'][0], 2);
    }
});
