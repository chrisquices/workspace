import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {MusicPlayer: {flags: ['required', 'multi-liner-attributes']}},
];

export default createUiRules(structure);
