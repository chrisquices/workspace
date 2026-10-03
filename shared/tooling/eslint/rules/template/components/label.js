import createComponentRules from '../../../helpers/components/create-rules.js';

export const structure = [
    {Label: {flags: ['required', 'one-liner', 'non-empty'], attributes: {for: ['required']}}},
];

export default createComponentRules(structure);
