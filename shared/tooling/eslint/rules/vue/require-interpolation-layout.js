export default {
    meta: {
        type: 'layout',
        docs: {description: 'Keep multiline interpolation entirely between the surrounding element tag lines.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            layout: 'Place multiline interpolation between the element\'s tags. Do not attach its opening or closing delimiters to the tag lines.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        return services.defineTemplateBodyVisitor({
            VExpressionContainer(node) {
                const element = node.parent;
                if (element.type !== 'VElement' || !element.endTag || !node.expression
                    || node.loc.start.line === node.loc.end.line) return;

                const openingAttached = element.startTag.loc.end.line === node.loc.start.line;
                const closingAttached = node.loc.end.line === element.endTag.loc.start.line;
                if (!openingAttached && !closingAttached) return;

                const before = sourceCode.text.slice(element.startTag.range[1], node.range[0]);
                const after = sourceCode.text.slice(node.range[1], element.endTag.range[0]);
                const isolated = element.children.every((child) => child === node
                    || (child.type === 'VText' && /^[\t \r\n\f]*$/u.test(sourceCode.getText(child))));
                let sensitive = false;

                for (let parent = element; parent?.type === 'VElement'; parent = parent.parent) {
                    if (['pre', 'textarea', 'script', 'style'].includes(parent.rawName)
                        || parent.startTag.attributes.some((attribute) => attribute.directive && attribute.key.name.name === 'pre')) {
                        sensitive = true;
                        break;
                    }
                }

                // Newline-only text at element boundaries is discarded by Vue; explicit spaces and mixed content are not safe to rewrite.
                const safe = isolated && !sensitive
                    && [before, after].every((gap) => gap === '' || (/^[\t \r\n\f]*$/u.test(gap) && /[\r\n]/u.test(gap)));
                const indent = sourceCode.lines[element.loc.start.line - 1].match(/^[\t ]*/u)[0];
                const parentIndent = element.parent?.type === 'VElement'
                    ? sourceCode.lines[element.parent.loc.start.line - 1].match(/^[\t ]*/u)[0] : '';
                const unit = indent.startsWith(parentIndent) && indent.length > parentIndent.length
                    ? indent.slice(parentIndent.length) : indent.includes('\t') ? '\t' : '    ';
                const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';

                context.report({
                    node,
                    messageId: 'layout',
                    fix: safe ? (fixer) => {
                        const fixes = [];
                        if (openingAttached) fixes.push(fixer.replaceTextRange([element.startTag.range[1], node.range[0]], newline + indent + unit));
                        if (closingAttached) fixes.push(fixer.replaceTextRange([node.range[1], element.endTag.range[0]], newline + indent));
                        return fixes;
                    } : undefined,
                });
            },
        });
    },
};
