export default {
    meta: {
        type: 'layout',
        docs: {
            description: 'Require exactly one blank line between top-level script, template, and style blocks in pass 2, after pass 1 removes blank lines from the Vue file.',
        },
        fixable: 'whitespace',
        schema: [],
        messages: {
            blockSpacing: 'Separate the top-level <{{previous}}> and <{{next}}> blocks with exactly one blank line immediately before <{{next}}>. Preserve block contents and intervening comments. This pass-2 rule restores required spacing after pass-1 cleanup.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const document = sourceCode.parserServices.getDocumentFragment?.();

        if (!document) {
            return {};
        }

        return {
            Program() {
                const blocks = document.children.filter(node => node.type === 'VElement' && ['script', 'template', 'style'].includes(node.rawName));
                const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

                for (let index = 1; index < blocks.length; index++) {
                    const previous = blocks[index - 1];
                    const next = blocks[index];
                    const between = sourceCode.text.slice(previous.range[1], next.range[0]);
                    const whitespace = between.match(/\s*$/u)[0];
                    const indentation = whitespace.match(/[^\S\r\n\u2028\u2029]*$/u)[0];
                    const padding = `${newline}${newline}${indentation}`;

                    if (whitespace === padding) {
                        continue;
                    }

                    context.report({
                        loc: next.startTag.loc,
                        messageId: 'blockSpacing',
                        data: { previous: previous.rawName, next: next.rawName },
                        fix(fixer) {
                            return fixer.replaceTextRange([next.range[0] - whitespace.length, next.range[0]], padding);
                        },
                    });
                }
            },
        };
    },
};
