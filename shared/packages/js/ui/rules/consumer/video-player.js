import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {VideoPlayer: {flags: ['required']}},
];

export default createComponentRules(structure);
