import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required', 'not-within:FieldContent']}},
    {Input: {
        flags: ['required', 'multi-liner-attributes', 'blank-line-after-if-next-sibling'],
        attributes: {id: ['required', 'non-empty'], type: ['required', 'non-empty']},
    }},
];

export default createUiRules(structure);
