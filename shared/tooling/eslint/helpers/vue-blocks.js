const blockNames = ['script', 'template', 'style'];

export function createVueBlocks(context) {
    const sourceCode = context.sourceCode;
    const document = sourceCode.parserServices.getDocumentFragment?.();

    if (!document) {
        return null;
    }

    const blocks = document.children.filter(function (node) {
        return node.type === 'VElement' && blockNames.includes(node.rawName);
    });
    // Vue permits self-closing components, though the HTML parser records this
    // diagnostic. Native vue/no-parsing-error also ignores it by default.
    const canFixStructure = document.errors.every(function (error) {
        return error.code === 'non-void-html-element-start-tag-with-trailing-solidus';
    }) && blocks.every(function (block) {
        return block.endTag || block.startTag.selfClosing;
    });

    return {
        sourceCode: sourceCode,
        blockNames: blockNames,
        blocks: blocks,
        canFixStructure: canFixStructure,
        newline: sourceCode.text.includes('\r\n') ? '\r\n' : '\n',
        canFixEmptyScript(block) {
            const contentEnd = block.endTag?.range[0] ?? block.startTag.range[1];
            const content = sourceCode.text.slice(block.startTag.range[1], contentEnd);
            const hasSource = block.startTag.attributes.some(function (attribute) {
                return !attribute.directive && attribute.key.name === 'src';
            });
            const hasOtherSetup = blocks.some(function (other) {
                return other !== block && other.rawName === 'script' && other.startTag.attributes.some(function (attribute) {
                    return !attribute.directive && attribute.key.name === 'setup';
                });
            });

            return canFixStructure && !content.trim() && !hasSource && !hasOtherSetup;
        },
    };
}

export function createRequiredVueBlockRule(name) {
    return {
        meta: {
            type: 'suggestion',
            docs: { description: `Require a top-level <${name}> block in every consumer Vue file, even when empty.` },
            fixable: 'code',
            schema: [],
            messages: {
                missingBlock: `Missing required top-level <${name}> block. Add it even if empty, keeping script before template before style.`,
            },
        },

        create(context) {
            const vue = createVueBlocks(context);

            if (!vue) {
                return {};
            }

            return {
                Program() {
                    const { sourceCode, blocks, blockNames, newline } = vue;

                    if (blocks.some(function (block) { return block.rawName === name; })) {
                        return;
                    }

                    context.report({
                        loc: { line: 1, column: 0 },
                        messageId: 'missingBlock',
                        fix(fixer) {
                            if (!vue.canFixStructure) {
                                return null;
                            }

                            const openingTag = name === 'script' ? '<script setup lang="ts">' : `<${name}>`;
                            const emptyBlock = `${openingTag}</${name}>`;
                            const nextBlock = blocks.find(function (block) {
                                return blockNames.indexOf(block.rawName) > blockNames.indexOf(name);
                            });

                            if (nextBlock) {
                                return fixer.insertTextBeforeRange(nextBlock.range, `${emptyBlock}${newline}${newline}`);
                            }

                            const lastBlock = blocks.at(-1);

                            if (lastBlock) {
                                return fixer.insertTextAfterRange(lastBlock.range, `${newline}${newline}${emptyBlock}`);
                            }

                            const separator = sourceCode.text && !sourceCode.text.endsWith('\n') ? newline : '';

                            return fixer.insertTextAfterRange([0, sourceCode.text.length], `${separator}${emptyBlock}${newline}`);
                        },
                    });
                },
            };
        },
    };
}

export function createVueBlockSpacingRule(name) {
    return {
        meta: {
            type: 'layout',
            docs: { description: `Require exactly one blank line between a top-level <${name}> block and the following top-level block.` },
            fixable: 'whitespace',
            schema: [],
            messages: {
                spacing: `Separate the top-level <${name}> block from the following <{{next}}> block with exactly one blank line immediately before <{{next}}>. Preserve block contents and intervening comments.`,
            },
        },

        create(context) {
            const vue = createVueBlocks(context);

            if (!vue) {
                return {};
            }

            return {
                Program() {
                    const { blocks, sourceCode } = vue;
                    const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

                    for (let index = 0; index < blocks.length - 1; index++) {
                        const block = blocks[index];

                        if (block.rawName !== name) {
                            continue;
                        }

                        const next = blocks[index + 1];
                        const between = sourceCode.text.slice(block.range[1], next.range[0]);
                        const whitespace = between.match(/\s*$/u)[0];
                        const indentation = whitespace.match(/[^\S\r\n\u2028\u2029]*$/u)[0];
                        const padding = `${newline}${newline}${indentation}`;

                        if (whitespace === padding) {
                            continue;
                        }

                        context.report({
                            loc: next.startTag.loc,
                            messageId: 'spacing',
                            data: { next: next.rawName },
                            fix(fixer) {
                                return fixer.replaceTextRange([next.range[0] - whitespace.length, next.range[0]], padding);
                            },
                        });
                    }
                },
            };
        },
    };
}
