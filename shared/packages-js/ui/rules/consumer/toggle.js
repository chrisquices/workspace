import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Toggle: {flags: ['required', 'comment-source', 'multi-liner', 'non-empty']}},
];

export default createComponentRules(structure);
