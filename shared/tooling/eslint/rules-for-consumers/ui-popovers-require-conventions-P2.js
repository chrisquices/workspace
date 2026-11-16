import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Popover: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {PopoverAnchor: {flags: ['optional', 'non-empty']}},
                {PopoverTrigger: {flags: ['optional', 'comment-source', 'non-empty']}},
                {BlankLine: {flags: ['required']}},
                {PopoverContent: {flags: ['required', 'non-empty']}},
            ],
        },
    },
];

export const headerStructure = [
    {
        PopoverHeader: {
            flags: ['required'],
            children: [
                {PopoverTitle: {flags: ['required', 'single-liner', 'non-empty']}},
                {PopoverDescription: {flags: ['optional', 'single-liner', 'non-empty']}},
                {BlankLine: {flags: ['required']}},
                {PopoverAction: {flags: ['optional', 'non-empty']}},
            ],
        },
    },
];

export default {
    ...createUiRules(structure),
    ...createUiRules(headerStructure),
};
