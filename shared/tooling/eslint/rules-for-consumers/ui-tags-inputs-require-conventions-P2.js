import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        TagsInput: {
            flags: ['required', 'blank-line-between-children', 'blank-line-after-if-next-sibling'],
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

export default createUiRules(structure);
