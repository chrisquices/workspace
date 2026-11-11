import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {
        InputGroup: {
            flags: ['required', 'blank-line-between-children', 'blank-line-after-if-next-sibling'],
            children: [
                {InputGroupAddon: {flags: ['optional', 'repeatable']}},
                {
                    Group: {
                        flags: ['required', 'one-of'],
                        children: [
                            {InputGroupInput: {flags: ['required', 'multi-liner-attributes']}},
                            {InputGroupTextarea: {flags: ['required', 'single-liner']}},
                        ],
                    },
                },
                {InputGroupAddon: {flags: ['optional', 'repeatable']}},
            ],
        },
    },
];

export const buttonStructure = [
    {Comment: {flags: ['required']}},
    {InputGroupButton: {flags: ['required', 'comment-source', 'multi-liner', 'non-empty']}},
];

export const textStructure = [
    {InputGroupText: {flags: ['required', 'single-liner', 'non-empty']}},
];

export default {
    ...createUiRules(structure),
    ...createUiRules(buttonStructure),
    ...createUiRules(textStructure),
};
