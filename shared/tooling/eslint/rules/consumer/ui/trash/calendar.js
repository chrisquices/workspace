import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},

    // Calendar renders its own header and grid; callers can customize its named slots.
    {Calendar: {flags: ['required']}},
];

export default createUiRules(structure);
