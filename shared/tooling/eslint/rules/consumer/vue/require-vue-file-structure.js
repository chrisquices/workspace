const blockNames = ['script', 'template', 'style'];

export default {
    meta: {
        type: 'suggestion',
        docs: {
            description: 'Require every consumer Vue file to contain top-level <script setup lang="ts">, <template>, and <style> blocks in that order, including empty blocks.',
        },
        fixable: 'code',
        schema: [],
        messages: {
            missingBlock: 'Missing required top-level <{{name}}> block. Add it even if empty. Keep the file ordered as <script setup lang="ts">, <template>, then <style>.',
            blockOrder: 'A top-level block is out of order. Move whole blocks with their contents so <script setup lang="ts"> comes first, <template> second, and <style> last.',
            scriptSetup: 'The top-level <script> block requires both setup and lang="ts". Update its opening tag and adapt its code to Vue script setup with TypeScript, preserving component behavior and other applicable attributes.',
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
                const blocks = document.children.filter(node => node.type === 'VElement' && blockNames.includes(node.rawName));
                const orderedBlocks = blocks.toSorted((left, right) => blockNames.indexOf(left.rawName) - blockNames.indexOf(right.rawName));
                const canFixStructure = document.errors.length === 0 && blocks.every(block => block.endTag || block.startTag.selfClosing);
                const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';

                for (const name of blockNames) {
                    if (!blocks.some(block => block.rawName === name)) {
                        context.report({
                            loc: { line: 1, column: 0 },
                            messageId: 'missingBlock',
                            data: { name },
                            fix(fixer) {
                                if (!canFixStructure) {
                                    return null;
                                }

                                const openingTag = name === 'script' ? '<script setup lang="ts">' : `<${name}>`;
                                const emptyBlock = `${openingTag}</${name}>`;
                                const nextBlock = blocks.find(block => blockNames.indexOf(block.rawName) > blockNames.indexOf(name));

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
                    }
                }

                let lastPosition = -1;

                for (const block of blocks) {
                    const position = blockNames.indexOf(block.rawName);

                    if (position < lastPosition) {
                        context.report({
                            loc: block.startTag.loc,
                            messageId: 'blockOrder',
                            fix(fixer) {
                                if (!canFixStructure) {
                                    return null;
                                }

                                return blocks.flatMap((originalBlock, index) => {
                                    if (originalBlock === orderedBlocks[index]) {
                                        return [];
                                    }

                                    return [fixer.replaceTextRange(originalBlock.range, sourceCode.getText(orderedBlocks[index]))];
                                });
                            },
                        });
                    }

                    lastPosition = Math.max(lastPosition, position);

                    if (block.rawName === 'script') {
                        const attributes = block.startTag.attributes;
                        const hasSetup = attributes.some(attribute => !attribute.directive && attribute.key.name === 'setup');
                        const hasTypeScript = attributes.some(attribute => !attribute.directive && attribute.key.name === 'lang' && attribute.value?.value === 'ts');

                        if (!hasSetup || !hasTypeScript) {
                            context.report({
                                loc: block.startTag.loc,
                                messageId: 'scriptSetup',
                                fix(fixer) {
                                    const contentEnd = block.endTag?.range[0] ?? block.startTag.range[1];
                                    const content = sourceCode.text.slice(block.startTag.range[1], contentEnd);
                                    const hasSource = attributes.some(attribute => !attribute.directive && attribute.key.name === 'src');
                                    const hasOtherSetup = blocks.some(other => other !== block && other.rawName === 'script' && other.startTag.attributes.some(attribute => !attribute.directive && attribute.key.name === 'setup'));

                                    if (!canFixStructure || content.trim() || hasSource || hasOtherSetup) {
                                        return null;
                                    }

                                    const otherAttributes = attributes
                                        .filter(attribute => attribute.directive || !['setup', 'lang'].includes(attribute.key.name))
                                        .map(attribute => sourceCode.getText(attribute));
                                    const extraAttributes = otherAttributes.length ? ` ${otherAttributes.join(' ')}` : '';
                                    const closingTag = block.startTag.selfClosing ? '/>' : '>';

                                    return fixer.replaceText(block.startTag, `<script setup lang="ts"${extraAttributes}${closingTag}`);
                                },
                            });
                        }
                    }
                }
            },
        };
    },
};
