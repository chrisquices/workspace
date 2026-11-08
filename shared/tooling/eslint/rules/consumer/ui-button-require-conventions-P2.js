// Keep Button structure, props, attributes, comments, spacing, layout, and the
// native-button restriction together as one component rule. Native elements
// require manual replacement to preserve behavior and choose the UI props.

import createUiRules, {combineUiRules} from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {
        Comment: {
            flags: ['required', 'not-within:TooltipTrigger,DialogClose,DropdownMenuTrigger'],
        },
    },
    {
        Button: {
            flags: ['required', 'label-required', 'label-after-first-icon', 'label-sr-only-when-dynamic', 'comment-source', 'multi-liner', 'single-liner-attributes', 'non-empty', 'no-blank-line-between-children'],
            attributes: {
                type: ['required', 'non-empty'],
                variant: ['required', 'non-empty'],
                size: ['required', 'non-empty'],
            },
        },
    },
];

export default combineUiRules('Require Button structure, props, attributes, comments, spacing, and layout conventions, and use of the UI Button instead of native buttons.', {
    ...createUiRules(structure),
    nativeButton: {
        meta: {
            messages: {
                nativeButton: 'Replace native <button> with the UI kit\'s <Button>. Preserve its behavior, import Button if needed, and specify type, variant, and size.',
            },
        },
        create(context) {
            const services = context.sourceCode.parserServices;
            if (!services.defineTemplateBodyVisitor) return {};

            return services.defineTemplateBodyVisitor({
                VElement(node) {
                    if (node.rawName !== 'button') return;

                    context.report({
                        loc: node.startTag.loc,
                        messageId: 'nativeButton',
                    });
                },
            });
        },
    },
});
