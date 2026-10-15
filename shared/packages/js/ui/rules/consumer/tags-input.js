import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        TagsInput: {
            flags: ['required', 'blank-line-between-children'],
            children: [
                {
                    TagsInputItem: {
                        flags: ['optional', 'repeatable', 'multi-liner'],
                        children: [
                            {TagsInputItemText: {flags: ['required', 'single-liner']}},
                            {TagsInputItemDelete: {flags: ['optional', 'single-liner']}},
                        ],
                    },
                },
                {TagsInputInput: {flags: ['required', 'single-liner']}},
            ],
        },
    },
];

export default createComponentRules(structure);
