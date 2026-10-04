import {hasExplicitElementLayout} from '../../helpers/components/layout.js';

export default {
    meta: {
        type: 'layout',
        docs: {description: 'Keep element tags and content consistently inline or on separate lines.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            layout: 'Use a consistent element layout: keep everything on one line, or separate the opening tag, content, and closing tag onto different lines.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;
        if (!services.defineTemplateBodyVisitor) return {};

        return services.defineTemplateBodyVisitor({
            // Component layout checks run on entry, including declared descendant layouts.
            'VElement:exit'(node) {
                if (!node.endTag || node.startTag.selfClosing
                    || node.parent?.type === 'VDocumentFragment'
                    || node.loc.start.line === node.loc.end.line
                    || hasExplicitElementLayout(sourceCode, node)) return;

                const start = node.startTag.range[1];
                const end = node.endTag.range[0];
                const content = sourceCode.text.slice(start, end);
                const leading = content.match(/^[\t \r\n\f]*/u)[0];
                const trailing = content.match(/[\t \r\n\f]*$/u)[0];
                const empty = leading.length === content.length;
                const openingSeparated = /[\r\n]/u.test(leading);
                const closingSeparated = /[\r\n]/u.test(trailing);
                if (openingSeparated && closingSeparated) return;

                let sensitive = false;
                for (let parent = node; parent?.type === 'VElement'; parent = parent.parent) {
                    if (['pre', 'textarea', 'script', 'style'].includes(parent.rawName)
                        || parent.startTag.attributes.some((attribute) => attribute.directive && attribute.key.name.name === 'pre')) {
                        sensitive = true;
                        break;
                    }
                }

                // Vue discards newline-only boundary text. Literal text and explicit spaces must survive unchanged.
                const boundarySafe = (side, gap) => {
                    if (gap !== '' && !/[\r\n]/u.test(gap)) return false;
                    const child = side === 'start' ? node.children[0] : node.children.at(-1);
                    return !child || child.type !== 'VText' || /^[\t \r\n\f]*$/u.test(sourceCode.getText(child));
                };
                const safe = !sensitive && (empty ? content === '' : (
                    (openingSeparated || boundarySafe('start', leading))
                    && (closingSeparated || boundarySafe('end', trailing))
                ));
                const indent = sourceCode.lines[node.loc.start.line - 1].match(/^[\t ]*/u)[0];
                const parentIndent = node.parent?.type === 'VElement'
                    ? sourceCode.lines[node.parent.loc.start.line - 1].match(/^[\t ]*/u)[0] : '';
                const unit = indent.startsWith(parentIndent) && indent.length > parentIndent.length
                    ? indent.slice(parentIndent.length) : indent.includes('\t') ? '\t' : '    ';
                const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';

                context.report({
                    node,
                    messageId: 'layout',
                    fix: safe ? (fixer) => {
                        if (empty) return fixer.replaceTextRange([start, end], newline + indent);
                        const fixes = [];
                        if (!openingSeparated) fixes.push(fixer.replaceTextRange([start, start + leading.length], newline + indent + unit));
                        if (!closingSeparated) fixes.push(fixer.replaceTextRange([end - trailing.length, end], newline + indent));
                        return fixes;
                    } : undefined,
                });
            },
        });
    },
};
