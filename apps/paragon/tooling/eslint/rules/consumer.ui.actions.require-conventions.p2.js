import createComponentRules from '../../../../../shared/tooling/eslint/helpers/create-component-rules.js';
import { combineUiRules } from '../../../../../shared/tooling/eslint/helpers/combine-ui-rules.js';
import { isProjectActionComponent } from '../../../../../shared/tooling/eslint/helpers/get-imported-vue-component-roots.js';
import { getVueAttributeBindings } from '../../../../../shared/tooling/eslint/helpers/get-vue-attribute-bindings.js';
import { unknownTemplateValue } from '../../../../../shared/tooling/eslint/helpers/get-static-template-value.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Action: {
            flags: ['required', 'comment-source:title'],
            attributes: {
                ref: ['required'],
                key: ['required'],
                type: ['required', 'non-empty'],
                title: ['required', 'non-empty'],
                'aria-label': ['required', 'non-empty'],
                tooltip: ['required'],
                '@trigger': ['required'],
            },
        },
    },
];

const checks = createComponentRules(structure, {matchRoot: isProjectActionComponent});

export default combineUiRules('Require explicit controls, accessible labels, tooltips and title comments on Paragon actions.', {
    attributes: checks['require-valid-action-attributes'],
    comments: checks['require-valid-action-comments'],
    values: {
        meta: {
            messages: {
                booleanTooltip: 'Use bare tooltip or bind :tooltip to a boolean.',
                emptyTrigger: 'Provide a handler for @trigger.',
            },
        },
        create(context) {
            const source = context.sourceCode;
            return source.parserServices.defineTemplateBodyVisitor({
                VElement(node) {
                    if (!isProjectActionComponent(context, node)) return;
                    const tooltip = getVueAttributeBindings(source, node)?.attributes.get('tooltip');
                    if (tooltip && tooltip.value !== unknownTemplateValue && typeof tooltip.value !== 'boolean'
                        && !(tooltip.value === '' && !tooltip.node.directive && !tooltip.node.value)) {
                        context.report({node: tooltip.node, messageId: 'booleanTooltip'});
                    }
                    const trigger = node.startTag.attributes.find(attr => attr.directive && attr.key.name.name === 'on'
                        && attr.key.argument?.name === 'trigger');
                    if (trigger && !trigger.value?.expression) context.report({node: trigger, messageId: 'emptyTrigger'});
                },
            });
        },
    },
});
