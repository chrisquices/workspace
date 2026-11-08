import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {
        Comment: {
            flags: ['required', 'not-within:TooltipTrigger,DialogClose']
        }
    },
    {
        Button: {
            flags: ['required', 'comment-source', 'multi-liner', 'single-liner-attributes', 'non-empty', 'no-blank-line-between-children'],
            attributes: {
                type: ['required', 'non-empty'],
                variant: ['required', 'non-empty'],
                size: ['required', 'non-empty'],
            },
        }
    },
];

export default createComponentRules(structure);
