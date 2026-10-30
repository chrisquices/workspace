import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required', 'not-within:FieldContent']}},
    {Input: {
        flags: ['required', 'multi-liner-attributes'],
        attributes: {id: ['required', 'non-empty'], type: ['required', 'non-empty']},
        attributeOrder: [
            'id',
            'name',
            'type',
            'v-model',
            'model-value',
            'default-value',
            'placeholder',
            'required',
            'min',
            'minlength',
            'max',
            'maxlength',
            'step',
            'accept',
            'error',
            'disabled',
            'readonly',
            'autofocus',
            'autocomplete',
            'inputmode',
            'passwordrules',
            'class',
            '@change',
            '@update:model-value',
        ],
    }},
];

export default createComponentRules(structure);
