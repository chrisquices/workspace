import createComponentRules from '../../../helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        InputGroup: {
            flags: ['required', 'blank-line-between-children'],
            children: [
                {InputGroupAddon: {flags: ['optional', 'repeatable']}},
                {
                    Group: {
                        flags: ['required', 'one-of'],
                        children: [
                            {InputGroupInput: {flags: ['required', 'single-liner']}},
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
    ...createComponentRules(structure),
    ...createComponentRules(buttonStructure),
    ...createComponentRules(textStructure),
};
