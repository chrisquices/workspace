import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        RadioGroup: {
            flags: ['required', 'non-empty'],
            children: [
                {Comment: {flags: ['required']}},
                {
                    Field: {
                        flags: ['required', 'repeatable'],
                        attributes: {
                            orientation: ['value:horizontal'],
                        },
                        children: [
                            {
                                RadioGroupItem: {
                                    flags: ['required', 'single-liner'],
                                    attributes: {
                                        id: ['non-empty'],
                                    },
                                },
                            },
                            {
                                FieldContent: {
                                    flags: ['required'],
                                    children: [
                                        {
                                            FieldLabel: {
                                                flags: ['required', 'comment-source', 'single-liner', 'non-empty'],
                                                attributes: {
                                                    for: ['non-empty', 'matches:RadioGroupItem.id'],
                                                },
                                            },
                                        },
                                        {FieldDescription: {flags: ['optional', 'single-liner', 'non-empty']}},
                                        {FieldError: {flags: ['optional']}},
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        },
    },
];

export const itemStructure = [
    {RadioGroupItem: {flags: ['required', 'single-liner']}},
];

export default {
    ...createComponentRules(structure),
    ...createComponentRules(itemStructure),
};
