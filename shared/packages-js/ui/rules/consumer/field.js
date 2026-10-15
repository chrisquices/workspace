import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Field: {
            flags: ['required', 'unordered', 'non-empty'],
            attributes: {'data-invalid': ['required', 'bound']},
            children: [
                {FieldLabel: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty'], attributes: {for: ['required', 'non-empty']}}},
                {FieldTitle: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty']}},
                {Checkbox: {flags: ['optional']}},
                {RadioGroup: {flags: ['optional']}},
                {RadioGroupItem: {flags: ['optional']}},
                {Switch: {flags: ['optional']}},
                {Toggle: {flags: ['optional']}},
                {Button: {flags: ['optional', 'repeatable']}},
                {Select: {flags: ['optional']}},
                {Combobox: {flags: ['optional']}},
                {DatePicker: {flags: ['optional']}},
                {
                    FieldContent: {
                        flags: ['required', 'unordered', 'non-empty'],
                        children: [
                            {FieldLabel: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty'], attributes: {for: ['required', 'non-empty']}}},
                            {FieldTitle: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty']}},
                            {Input: {flags: ['optional']}},
                            {Textarea: {flags: ['optional']}},
                            {Select: {flags: ['optional']}},
                            {Combobox: {flags: ['optional']}},
                            {DatePicker: {flags: ['optional']}},
                            {Slider: {flags: ['optional']}},
                            {NumberField: {flags: ['optional']}},
                            {InputGroup: {flags: ['optional']}},
                            {InputOTP: {flags: ['optional']}},
                            {TagsInput: {flags: ['optional']}},
                            {FieldDescription: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty']}},
                            {FieldError: {flags: ['optional'], attributes: {errors: ['required', 'bound']}}},
                            {div: {flags: ['optional', 'repeatable']}},
                        ],
                    },
                },
            ],
        },
    },
];

export const groupStructure = [
    {
        FieldGroup: {
            flags: ['required', 'unordered', 'non-empty'],
            children: [
                {Field: {flags: ['optional', 'repeatable']}},
                {FieldSet: {flags: ['optional', 'repeatable']}},
                {FieldSeparator: {flags: ['optional', 'repeatable', 'single-liner']}},
            ],
        },
    },
];

export const setStructure = [
    {Comment: {flags: ['required']}},
    {
        FieldSet: {
            flags: ['required'],
            children: [
                {FieldLegend: {flags: ['required', 'comment-source', 'single-liner', 'non-empty']}},
                {BlankLine: {flags: ['required']}},
                {FieldGroup: {flags: ['required']}},
            ],
        },
    },
];

export default {
    ...createComponentRules(structure, {propsScope: 'family'}),
    ...createComponentRules(groupStructure, {propsScope: 'root'}),
    ...createComponentRules(setStructure),
};
