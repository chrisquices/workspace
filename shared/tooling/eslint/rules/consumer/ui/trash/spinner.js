import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Spinner: {flags: ['required', 'single-liner', 'single-liner-attributes']}},
];

export default createUiRules(structure);
