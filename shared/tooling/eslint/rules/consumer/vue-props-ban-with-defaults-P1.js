import { createVuePropsVisitor, propsMacroName } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Disallow withDefaults in consumer Vue script setup.' },
        fixable: 'code',
        schema: [],
        messages: {
            defaults: 'Remove withDefaults and use a direct defineProps declaration. Review existing defaults and callers to preserve intended behavior during the rewrite.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            withDefaults(node) {
                context.report({
                    node: node,
                    messageId: 'defaults',
                    fix(fixer) {
                        const [props, defaults] = node.arguments;
                        const sourceCode = context.sourceCode;

                        if (node.arguments.length !== 2 || props?.type !== 'CallExpression'
                            || propsMacroName(props.callee, sourceCode) !== 'defineProps'
                            || defaults?.type !== 'ObjectExpression' || defaults.properties.length !== 0
                            || sourceCode.getCommentsInside(node).some(function (comment) {
                                return comment.range[0] < props.range[0] || comment.range[1] > props.range[1];
                            })) {
                            return null;
                        }

                        return fixer.replaceText(node, sourceCode.getText(props));
                    },
                });
            },
        });
    },
};
