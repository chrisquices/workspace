import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {DotLoader: {flags: ['required', 'single-liner', 'single-liner-attributes']}},
];

export default createComponentRules(structure);
