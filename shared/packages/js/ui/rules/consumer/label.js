import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Label: {flags: ['required', 'single-liner', 'non-empty'], attributes: {for: ['required']}}},
];

export default createComponentRules(structure);
