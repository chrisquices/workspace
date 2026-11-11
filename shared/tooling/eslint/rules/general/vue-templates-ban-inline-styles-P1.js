// Report authored inline styles in Vue templates; choosing classes and preserving
// runtime styling requires manual changes. Unknown dynamic keys/spreads are not
// assumed to contain style. Only inspect properties supplied to the element.
import {propertyName, unwrapExpression} from '#eslint/rules/shared/import-bindings.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Ban inline style attributes and identifiable style bindings on native elements and components in Vue templates.'},
        schema: [],
        messages: {
            inlineStyle: 'Remove this inline style. Move styling into CSS classes in the component’s style block or use existing utility classes. Preserve dynamic behavior when replacing bound styles.',
        },
    },
    create(context) {
        const services = context.sourceCode.parserServices;
        if (!services.defineTemplateBodyVisitor) return {};
        const isStyle = (name) => typeof name === 'string' && name.toLowerCase() === 'style';

        function checkObject(expression) {
            expression = unwrapExpression(expression);
            if (!expression) return;
            if (expression.type === 'ParenthesizedExpression') {
                checkObject(expression.expression);
            } else if (expression.type === 'ObjectExpression') {
                for (const property of expression.properties) {
                    if (property.type === 'SpreadElement') checkObject(property.argument);
                    else if (isStyle(propertyName(property))) context.report({node: property, messageId: 'inlineStyle'});
                }
            } else if (expression.type === 'ConditionalExpression') {
                checkObject(expression.consequent);
                checkObject(expression.alternate);
            } else if (expression.type === 'LogicalExpression') {
                checkObject(expression.left);
                checkObject(expression.right);
            } else if (expression.type === 'SequenceExpression') {
                checkObject(expression.expressions.at(-1));
            }
        }

        return services.defineTemplateBodyVisitor({
            VAttribute(node) {
                if (!node.directive) {
                    if (isStyle(node.key.name)) context.report({node, messageId: 'inlineStyle'});
                    return;
                }
                if (node.key.name.name !== 'bind') return;
                const argument = node.key.argument;
                if (!argument) {
                    checkObject(node.value?.expression);
                    return;
                }
                const name = argument.type === 'VIdentifier' ? argument.name
                    : propertyName({computed: true, key: unwrapExpression(argument.expression)});
                if (isStyle(name)) context.report({node, messageId: 'inlineStyle'});
            },
        });
    },
};
