import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {MusicPlayer: {flags: ['required', 'multi-liner-attributes']}},
];

export default createComponentRules(structure);
