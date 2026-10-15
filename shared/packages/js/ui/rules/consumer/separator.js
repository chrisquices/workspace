import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required', 'text:Separator']}},
    {Separator: {flags: ['required', 'single-liner']}},
];

export default createComponentRules(structure);
