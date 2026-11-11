import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Badge: {flags: ['required', 'comment-source', 'multi-liner', 'blank-line-after-if-next-sibling']}},
];

export default createUiRules(structure);
