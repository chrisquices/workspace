import { CssSyntaxError, parse } from 'postcss';

const bannerWidth = 120;

function checkRegions(context, comments) {
    const sourceCode = context.sourceCode;
    const stack = [];

    for (const comment of comments.toSorted((left, right) => left.range[0] - right.range[0])) {
        const raw = sourceCode.text.slice(...comment.range);
        let opening = '//';
        let closing = '';

        if (comment.type === 'HTMLComment') {
            opening = '<!--';
            closing = '-->';
        } else if (comment.type === 'Block') {
            opening = raw.match(/^\/\*+/u)[0];
            closing = '*/';
        } else if (comment.type !== 'Line') {
            continue;
        }

        const body = raw.slice(opening.length, raw.length - closing.length).trim();
        const marker = /^#?(region|endregion)\b/iu.exec(body);

        if (!marker) {
            continue;
        }

        const ending = closing ? ` ${closing}` : '';
        const line = sourceCode.lines[comment.loc.start.line - 1];
        const standalone = comment.loc.start.line === comment.loc.end.line
            && line.slice(0, comment.loc.start.column).trim() === ''
            && line.slice(comment.loc.end.column).trim() === '';

        if (marker[1].toLowerCase() === 'endregion') {
            if (!standalone || raw !== `${opening} endregion${ending}`) {
                context.report({
                    loc: comment.loc,
                    messageId: 'endFormat',
                    data: { example: `${opening} endregion${ending}` },
                });
            }

            if (!stack.pop()) {
                context.report({ loc: comment.loc, messageId: 'unmatchedEnd' });
            }

            continue;
        }

        stack.push(comment);
        const banner = /^region --- (\S(?:.*\S)?) (-+)$/u.exec(body);

        if (!standalone || !banner || raw !== `${opening} ${body}${ending}`) {
            context.report({
                loc: comment.loc,
                messageId: 'format',
                data: { example: `${opening} region --- Meaningful Name ---${ending}` },
            });
            continue;
        }

        const length = Array.from(line).length;

        if (length !== bannerWidth) {
            const dashCount = banner[2].length;
            const requiredDashes = dashCount + bannerWidth - length;
            const dashEnd = comment.range[1] - ending.length;

            context.report({
                loc: comment.loc,
                messageId: 'length',
                data: { length },
                fix: requiredDashes > 0
                    ? fixer => fixer.replaceTextRange([dashEnd - dashCount, dashEnd], '-'.repeat(requiredDashes))
                    : undefined,
            });
        }
    }

    for (const opening of stack) {
        context.report({ loc: opening.loc, messageId: 'unclosed' });
    }
}

export default {
    meta: {
        type: 'layout',
        docs: {
            description: 'Validate paired frontend region comments with 120-character opening banners, including indentation and comment delimiters. Autofix only trailing dash padding. Check each Vue script, template, expression, and style section independently in pass 2.',
        },
        fixable: 'code',
        schema: [],
        messages: {
            format: 'Use a single standalone region opening with this syntax {{example}}. Keep exactly three dashes before a meaningful title and trailing dashes after it. Pad the whole line to 120 characters, including indentation and comment delimiters.',
            length: 'This region opening contains {{length}} characters. Make the whole line exactly 120 characters, including indentation and comment delimiters, by resizing only the trailing dashes. Shorten the title manually if it cannot fit with at least one trailing dash.',
            endFormat: 'Close the region with a standalone {{example}} comment. Use lowercase endregion with no title or dash padding.',
            unmatchedEnd: 'This endregion has no matching region in this code section. Add the intended opening marker or remove the unmatched closing marker. Nest region pairs in opening and closing order.',
            unclosed: 'Close this region with a standalone endregion comment in the same code section, using that section\'s comment syntax. Keep nested region pairs balanced.',
            invalidCss: 'Unable to validate region markers in this <style> block because its CSS is invalid. {{reason}}. Fix the CSS syntax and rerun pass 2.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;
        const document = services.getDocumentFragment?.();
        const visitor = {
            Program() {
                const comments = sourceCode.getAllComments();

                if (!document) {
                    checkRegions(context, comments);
                    return;
                }

                const elements = document.children.filter(node => node.type === 'VElement');
                const scripts = elements.filter(node => node.rawName === 'script');
                const templates = elements.filter(node => node.rawName === 'template');
                const markupComments = document.comments.filter(comment => comment.type === 'HTMLComment');

                for (const script of scripts) {
                    checkRegions(context, comments.filter(comment => comment.range[0] >= script.startTag.range[1]
                        && comment.range[1] <= (script.endTag?.range[0] ?? script.range[1])));
                }

                for (const template of templates) {
                    checkRegions(context, markupComments.filter(comment => comment.range[0] >= template.range[0]
                        && comment.range[1] <= template.range[1]));
                }

                checkRegions(context, markupComments.filter(comment => !templates.some(template => comment.range[0] >= template.range[0]
                    && comment.range[1] <= template.range[1])));

                const styles = elements.filter(node => node.rawName === 'style' && node.endTag);

                for (const style of styles) {
                    const language = style.startTag.attributes.find(attribute => !attribute.directive && attribute.key.name === 'lang')?.value?.value;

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
                    const styleComments = [];

                    root.walkComments(node => {
                        const start = offset + node.source.start.offset;
                        const end = offset + node.source.end.offset;

                        styleComments.push({
                            type: 'Block',
                            range: [start, end],
                            loc: { start: sourceCode.getLocFromIndex(start), end: sourceCode.getLocFromIndex(end) },
                        });
                    });

                    checkRegions(context, styleComments);
                }
            },
        };

        if (document && services.defineTemplateBodyVisitor) {
            return services.defineTemplateBodyVisitor({
                VExpressionContainer(node) {
                    checkRegions(context, document.comments.filter(comment => comment.type !== 'HTMLComment'
                        && comment.range[0] >= node.range[0] && comment.range[1] <= node.range[1]));
                },
            }, visitor);
        }

        return visitor;
    },
};
