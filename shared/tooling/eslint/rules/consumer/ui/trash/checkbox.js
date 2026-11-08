import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required', 'not-within:Field']}},
    {Checkbox: {flags: ['required', 'single-liner']}},
];

export default createUiRules(structure);
