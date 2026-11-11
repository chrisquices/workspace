import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Label: {flags: ['required', 'single-liner', 'non-empty', 'blank-line-after-if-next-sibling'], attributes: {for: ['required']}}},
];

export default createUiRules(structure);
