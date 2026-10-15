import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        NativeSelect: {
            flags: ['required', 'unordered', 'non-empty'],
            children: [
                {NativeSelectOption: {flags: ['optional', 'repeatable', 'single-liner']}},
                {
                    NativeSelectOptGroup: {
                        flags: ['optional', 'repeatable'],
                        children: [
                            {NativeSelectOption: {flags: ['required', 'repeatable', 'single-liner']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default createComponentRules(structure);
