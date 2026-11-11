import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Kbd: {flags: ['required', 'single-liner', 'non-empty', 'blank-line-after-if-next-sibling']}},
];

export const groupStructure = [
    {
        KbdGroup: {
            flags: ['required'],
            children: [
                {Kbd: {flags: ['required', 'repeatable']}},
            ],
        },
    },
];

export default {
    ...createUiRules(structure),
    ...createUiRules(groupStructure, {propsScope: 'root'}),
};
