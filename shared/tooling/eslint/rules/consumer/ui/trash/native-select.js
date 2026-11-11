import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        NativeSelect: {
            flags: ['required', 'unordered', 'non-empty', 'blank-line-after-if-next-sibling'],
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

export default createUiRules(structure);
