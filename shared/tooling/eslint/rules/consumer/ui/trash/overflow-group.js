import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {OverflowGroup: {flags: ['required', 'single-liner', 'blank-line-after-if-next-sibling']}},
];

export default createUiRules(structure);
