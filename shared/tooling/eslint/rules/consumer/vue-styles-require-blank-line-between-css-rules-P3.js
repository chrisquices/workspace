import { CssSyntaxError, parse } from 'postcss';

export default {
    meta: {
        type: 'layout',
        docs: {
            description: 'Require exactly one blank line between sibling CSS rules and at-rules inside Vue style blocks, including nested rules. Run in pass 2 after blank-line cleanup.',
        },
        fixable: 'whitespace',
        schema: [],
        messages: {
            ruleSpacing: 'Separate this CSS rule from the preceding sibling rule with exactly one blank line. Preserve indentation, declarations, and intervening comments. This pass-2 rule restores CSS spacing after pass-1 cleanup.',
            invalidCss: 'Unable to enforce CSS rule spacing because this <style> block contains invalid CSS. {{reason}}. Fix the CSS syntax and rerun pass 2.',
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
                const styles = document.children.filter((function (node) { return (node.type === 'VElement' && node.rawName === 'style' && node.endTag); }));
                const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

                for (const style of styles) {
                    const language = style.startTag.attributes.find((function (attribute) { return (!attribute.directive && attribute.key.name === 'lang'); }))?.value?.value;

                    if (language && language !== 'css' && language !== 'postcss') {
                        continue;
                    }

                    const contentStart = style.startTag.range[1];
                    const content = sourceCode.text.slice(contentStart, style.endTag.range[0]);
                    let root;

                    try {
                        root = parse(content, { from: context.filename });
                    } catch (error) {
                        if (!(error instanceof CssSyntaxError)) {
                            throw error;
                        }

                        context.report({ loc: style.startTag.loc, messageId: 'invalidCss', data: { reason: error.reason } });
                        continue;
                    }

                    const offset = contentStart + (root.source.input.hasBOM ? 1 : 0);

                    root.walk((function (node) {
                        if (node.type !== 'rule' && node.type !== 'atrule') {
                            return;
                        }

                        let previous = node.prev();

                        while (previous?.type === 'comment') {
                            if (/^(?:\s*\*)*\s*#?(?:region|endregion)\b/iu.test(previous.text)) {
                                return;
                            }

                            previous = previous.prev();
                        }

                        if (!previous || (previous.type !== 'rule' && previous.type !== 'atrule')) {
                            return;
                        }

                        const whitespace = node.raws.before ?? '';
                        const indentation = whitespace.match(/[^\S\r\n\u2028\u2029]*$/u)[0];
                        const padding = `${newline}${newline}${indentation}`;

                        if (whitespace === padding) {
                            return;
                        }

                        const start = offset + node.source.start.offset;

                        context.report({
                            loc: sourceCode.getLocFromIndex(start),
                            messageId: 'ruleSpacing',
                            fix(fixer) {
                                return fixer.replaceTextRange([start - whitespace.length, start], padding);
                            },
                        });
                    }));
                }
            },
        };
    },
};
