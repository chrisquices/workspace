import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required', 'text:Separator']}},
    {Separator: {flags: ['required', 'single-liner', 'blank-line-after-if-next-sibling']}},
];

export default createUiRules(structure);
