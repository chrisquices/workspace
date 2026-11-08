import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {DatePicker: {flags: ['required', 'self-closing', 'multi-liner-attributes']}},
];

export default createUiRules(structure);
