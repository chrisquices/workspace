import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        NumberField: {
            flags: ['required', 'multi-liner-attributes'],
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

export default createComponentRules(structure, {propsScope: 'family'});
