import createComponentRules from '#eslint/helpers/create-component-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {TruncateMiddle: {flags: ['required', 'comment-source', 'single-liner', 'non-empty']}},
];

export default createComponentRules(structure);
