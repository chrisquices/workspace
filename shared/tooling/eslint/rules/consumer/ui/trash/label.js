import createComponentRules from '#eslint/helpers/create-component-rules.js';

export const structure = [
    {Label: {flags: ['required', 'single-liner', 'non-empty'], attributes: {for: ['required']}}},
];

export default createComponentRules(structure);
