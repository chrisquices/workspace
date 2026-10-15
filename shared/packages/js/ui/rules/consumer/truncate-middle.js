import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {TruncateMiddle: {flags: ['required', 'comment-source', 'single-liner', 'non-empty']}},
];

export default createComponentRules(structure);
