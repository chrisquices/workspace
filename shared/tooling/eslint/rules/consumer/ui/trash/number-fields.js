import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        NumberField: {
            flags: ['required', 'multi-liner-attributes', 'blank-line-after-if-next-sibling'],
            children: [
                {Label: {flags: ['optional']}},
                {
                    NumberFieldContent: {
                        flags: ['required'],
                        children: [
                            {NumberFieldDecrement: {flags: ['optional', 'single-liner']}},
                            {NumberFieldInput: {flags: ['required', 'single-liner']}},
                            {NumberFieldIncrement: {flags: ['optional', 'single-liner']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default createUiRules(structure, {propsScope: 'family'});
