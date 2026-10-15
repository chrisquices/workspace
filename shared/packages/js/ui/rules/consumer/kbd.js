import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Kbd: {flags: ['required', 'single-liner', 'non-empty']}},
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
    ...createComponentRules(structure),
    ...createComponentRules(groupStructure, {propsScope: 'root'}),
};
