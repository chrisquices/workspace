import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Caption: {flags: ['required', 'comment-source', 'single-liner', 'non-empty']}},
];

export default createComponentRules(structure);
