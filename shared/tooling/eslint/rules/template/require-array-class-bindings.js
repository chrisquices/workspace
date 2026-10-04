function unwrap(expression) {
    while (expression && [
        'TSAsExpression', 'TSTypeAssertion', 'TSNonNullExpression',
        'TSSatisfiesExpression', 'ParenthesizedExpression',
    ].includes(expression.type)) {
        expression = expression.expression;
    }

    return expression;
}

function literalString(expression) {
    expression = unwrap(expression);

    if (expression?.type === 'Literal' && typeof expression.value === 'string') return expression.value;
    if (expression?.type === 'TemplateLiteral' && !expression.expressions.length) return expression.quasis[0].value.cooked;
    if (expression?.type === 'BinaryExpression' && expression.operator === '+') {
        const left = literalString(expression.left);
        const right = literalString(expression.right);

        if (left !== undefined && right !== undefined) return left + right;
    }

    return undefined;
}

function isClass(attribute) {
    if (!attribute.directive) return attribute.key.name === 'class';
    if (attribute.key.name.name !== 'bind') return false;

    const argument = attribute.key.argument;

    return argument?.type === 'VIdentifier'
        ? argument.name === 'class'
        : literalString(argument?.expression) === 'class';
}

function unorderedDefaults(array) {
    let dynamic = false;

    for (const entry of array.elements) {
        if (!entry) continue;

        if (literalString(entry) !== undefined) {
            if (dynamic) return true;
        } else {
            dynamic = true;
        }
    }

    return false;
}

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require class arrays with count-based line layout, literal defaults first, single-line ternaries and object entries, and no separate static class attribute.'},
        fixable: 'code',
        schema: [],
        messages: {
            array: 'Use an array for :class on <{{ element }}>: :class="[defaultClasses, dynamicClasses]".',
            mixed: 'Do not combine class and :class on <{{ element }}>. Move default classes to the beginning of the :class array and remove class.',
            order: 'Move literal default classes before dynamic entries in the :class array on <{{ element }}>; preserve the order of dynamic entries.',
            object: 'Keep each object entry in :class on <{{ element }}> on one line, without an internal trailing comma. Preserve its properties and values.',
            ternary: 'Keep the entire ternary in :class on <{{ element }}> on one line: condition ? classes : classes.',
            singleItem: 'Keep :class with zero or one array item on one line on <{{ element }}>.',
            multipleItems: 'Put each item of the :class array on its own line on <{{ element }}>, with the brackets on the surrounding lines.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        const tokens = services.getTemplateBodyTokenStore();

        function singleLineEdits(expression) {
            const parts = tokens.getTokens(expression, {includeComments: true});

            // Preserve comments and multiline literal contents; never change their meaning.
            if (parts.some((token) => ['Block', 'Line'].includes(token.type)
                || /[\r\n\u2028\u2029]/u.test(sourceCode.getText(token)))) return null;

            const pending = [expression];

            while (pending.length) {
                const node = pending.pop();

                // Joining statement lines inside a function can change automatic semicolon insertion.
                if (['FunctionExpression', 'ArrowFunctionExpression', 'ClassExpression'].includes(node.type)) return null;

                for (const key of sourceCode.visitorKeys[node.type] ?? []) {
                    const children = Array.isArray(node[key]) ? node[key] : [node[key]];
                    pending.push(...children.filter((child) => child?.type));
                }
            }

            const fixes = [];

            for (let index = 1; index < parts.length; index++) {
                const range = [parts[index - 1].range[1], parts[index].range[0]];
                const gap = sourceCode.text.slice(...range);

                if (/^[\t \r\n\u2028\u2029]+$/u.test(gap) && /[\r\n\u2028\u2029]/u.test(gap)) {
                    fixes.push({range, text: ' '});
                }
            }

            return fixes;
        }

        function singleLineText(expression) {
            const text = sourceCode.getText(expression);

            if (!/[\r\n\u2028\u2029]/u.test(text)) return text;

            const edits = singleLineEdits(expression);

            if (!edits) return undefined;

            let result = text;

            for (const {range, text: replacement} of edits.toReversed()) {
                const start = range[0] - expression.range[0];
                const end = range[1] - expression.range[0];
                result = result.slice(0, start) + replacement + result.slice(end);
            }

            return result;
        }

        function formatArray(attribute, parts) {
            const indent = sourceCode.lines[attribute.loc.start.line - 1].match(/^[\t ]*/)[0];
            const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';

            return parts.length > 1
                ? `[${newline}${parts.map((part) => `${indent}    ${part},`).join(newline)}${newline}${indent}]`
                : `[${parts.join(', ')}]`;
        }

        function arrayLayout(attribute, array) {
            if (array.elements.length <= 1) {
                return attribute.value.loc.start.line !== attribute.value.loc.end.line ? 'singleItem' : undefined;
            }

            let previous = array.loc.start.line;

            for (const entry of array.elements) {
                if (!entry) continue;
                if (entry.loc.start.line <= previous) return 'multipleItems';

                previous = entry.loc.end.line;
            }

            return array.loc.end.line <= previous ? 'multipleItems' : undefined;
        }

        function arrayParts(array) {
            const parts = [];

            for (const entry of array.elements) {
                if (!entry) return undefined;

                const text = array.elements.length === 1 ? singleLineText(entry) : sourceCode.getText(entry);

                if (text === undefined) return undefined;

                parts.push(entry.type === 'SequenceExpression' ? `(${text})` : text);
            }

            return parts;
        }

        function fixBinding(fixer, node, attribute, defaults, expression, array) {
            const bindings = node.startTag.attributes.filter((item) => item.directive && isClass(item));
            const unknownBindings = node.startTag.attributes.some((item) => item.directive
                && item.key.name.name === 'bind'
                && (!item.key.argument || (item.key.argument.type !== 'VIdentifier'
                    && literalString(item.key.argument.expression) === undefined)));

            // Duplicate bindings, modifiers, assertions, and comments need manual review.
            if (!attribute.value || bindings.length !== 1 || defaults.length > 1 || attribute.key.modifiers.length
                || (defaults.length && unknownBindings)
                || (array && expression !== array)
                || (attribute.value && !expression)
                || (array && array.elements.some((entry) => !entry))
                || tokens.getTokens(attribute, {includeComments: true}).some((token) => ['Block', 'Line'].includes(token.type))) return null;

            const quote = attribute.value ? sourceCode.text[attribute.value.range[0]] : '"';

            if (!['"', "'"].includes(quote)) return null;

            const entries = array ? array.elements : [];
            const ordered = [
                ...entries.filter((entry) => literalString(entry) !== undefined),
                ...entries.filter((entry) => literalString(entry) === undefined),
            ];
            const parts = arrayParts({...array, elements: ordered});

            if (!parts) return null;

            if (!array) {

                // Keep parentheses and entities from the authored value intact.
                const raw = defaults.length ? sourceCode.getText(attribute.value) : singleLineText(attribute.value);

                if (raw === undefined) return null;

                const text = raw.slice(1, -1).trim();
                parts.push(unwrap(expression)?.type === 'SequenceExpression' ? `(${text})` : text);
            }

            if (defaults.length) {
                const value = (defaults[0].value?.value ?? '')
                    .replace(/\\/g, '\\\\').replace(/'/g, "\\'")
                    .replace(/\r/g, '\\r').replace(/\n/g, '\\n')
                    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
                const literal = (`'${value}'`)
                    .replace(/&/g, '&amp;')
                    .replace(quote === '"' ? /"/g : /'/g, quote === '"' ? '&quot;' : '&#39;');
                parts.unshift(literal);
            }

            const value = formatArray(attribute, parts);
            const fixes = [fixer.replaceText(attribute, `${sourceCode.getText(attribute.key)}=${quote}${value}${quote}`)];

            for (const item of defaults) {
                let start = item.range[0];

                while (start > node.startTag.range[0] && /\s/u.test(sourceCode.text[start - 1])) start -= 1;

                fixes.push(fixer.removeRange([start, item.range[1]]));
            }

            return fixes;
        }

        return services.defineTemplateBodyVisitor({
            ObjectExpression(expression) {
                let entry = expression;

                while (entry.parent && unwrap(entry.parent) === expression) entry = entry.parent;

                const array = entry.parent;

                if (array?.type !== 'ArrayExpression' || !array.elements.includes(entry)) return;

                let container = array;

                while (container.parent && unwrap(container.parent) === array) container = container.parent;

                const attribute = container.parent?.parent;

                if (container.parent?.type !== 'VExpressionContainer' || attribute?.type !== 'VAttribute'
                    || !attribute.directive || !isClass(attribute)) return;

                const parts = tokens.getTokens(expression);
                const trailingComma = parts.at(-2)?.value === ',' ? parts.at(-2) : undefined;

                if (expression.loc.start.line === expression.loc.end.line && !trailingComma) return;

                context.report({
                    node: expression,
                    messageId: 'object',
                    data: {element: attribute.parent.parent.rawName},
                    fix(fixer) {
                        const edits = singleLineEdits(expression);

                        if (!edits) return null;

                        const fixes = edits.map(({range, text}) => fixer.replaceTextRange(range, text));

                        if (trailingComma) fixes.push(fixer.remove(trailingComma));

                        return fixes;
                    },
                });
            },
            ConditionalExpression(expression) {
                if (expression.loc.start.line === expression.loc.end.line) return;

                let attribute = expression.parent;

                while (attribute && attribute.type !== 'VAttribute') attribute = attribute.parent;

                if (!attribute?.directive || !isClass(attribute)
                    || unwrap(attribute.value?.expression)?.type !== 'ArrayExpression') return;

                context.report({
                    node: expression,
                    messageId: 'ternary',
                    data: {element: attribute.parent.parent.rawName},
                    fix: (fixer) => singleLineEdits(expression)?.map(({range, text}) => fixer.replaceTextRange(range, text)),
                });
            },
            VElement(node) {
                const attributes = node.startTag.attributes.filter(isClass);
                const defaults = attributes.filter((attribute) => !attribute.directive);

                for (const attribute of attributes.filter((item) => item.directive)) {
                    const expression = attribute.value?.expression;
                    const value = unwrap(expression);
                    const array = value?.type === 'ArrayExpression' ? value : undefined;
                    const messageId = defaults.length ? 'mixed' : !array ? 'array' : unorderedDefaults(array) ? 'order' : arrayLayout(attribute, array);

                    if (!messageId) continue;

                    context.report({
                        node: attribute,
                        messageId,
                        data: {element: node.rawName},
                        fix(fixer) {
                            if (array && expression !== array && ['singleItem', 'multipleItems'].includes(messageId)) {
                                if (messageId === 'singleItem') {
                                    const text = singleLineText(attribute.value);

                                    if (text === undefined) return null;

                                    const compact = text[0] + text.slice(1, -1).trim() + text.at(-1);

                                    return compact === sourceCode.getText(attribute.value) ? null : fixer.replaceText(attribute.value, compact);
                                }

                                const parts = arrayParts(array);

                                if (!parts || tokens.getTokens(attribute, {includeComments: true}).some((token) => ['Block', 'Line'].includes(token.type))) return null;

                                return fixer.replaceText(array, formatArray(attribute, parts));
                            }

                            return fixBinding(fixer, node, attribute, defaults, expression, array);
                        },
                    });
                }
            },
        });
    },
};
