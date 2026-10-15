import {createErrorReporterHelpers, unwrap, propertyName} from '../../helpers/ui-interactions/error-reporter.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require literal kebab-case IDs when calling a shared error reporter.'},
        schema: [],
        messages: {
            id: 'Use a literal kebab-case error ID: lowercase words separated by single hyphens, with no spaces or underscores.',
        },
    },

    create(context) {
        const {binding, isSharedFactory} = createErrorReporterHelpers(context);

        function isReporter(expression, seen = new Set()) {
            expression = unwrap(expression);
            if (!expression) return false;
            if (expression.type === 'CallExpression') return isSharedFactory(expression.callee);
            if (expression.type !== 'Identifier') return false;
            const variable = binding(expression);
            if (!variable || seen.has(variable)) return false;
            seen.add(variable);
            return variable.defs.some(definition => definition.node.type === 'VariableDeclarator'
                && definition.node.id.type === 'Identifier' && isReporter(definition.node.init, seen));
        }

        return {
            CallExpression(node) {
                const callee = unwrap(node.callee);
                let argument;
                if (isReporter(callee)) {
                    argument = node.arguments[0];
                } else if (callee.type === 'MemberExpression' && isReporter(callee.object)) {
                    const method = propertyName(callee);
                    if (method === 'call') argument = node.arguments[1];
                    else if (method === 'apply') {
                        const values = unwrap(node.arguments[1]);
                        argument = values?.type === 'ArrayExpression' ? values.elements[0] : null;
                    } else return;
                } else return;

                argument = unwrap(argument);
                if (argument?.type !== 'Literal' || typeof argument.value !== 'string'
                    || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(argument.value)) {
                    context.report({node: argument ?? node, messageId: 'id'});
                }
            },
        };
    },
};
