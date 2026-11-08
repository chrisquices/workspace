import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Toggle: {flags: ['required', 'comment-source', 'multi-liner', 'non-empty']}},
];

export default createUiRules(structure);
