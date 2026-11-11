import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        ButtonGroup: {
            flags: ['required', 'non-empty', 'unordered', 'blank-line-after-if-next-sibling'],
            children: [
                {Button: {flags: ['optional', 'repeatable']}},
                {Comment: {flags: ['required']}},
                {ButtonGroupText: {flags: ['optional', 'repeatable', 'single-liner', 'non-empty', 'comment-source']}},
                {Comment: {flags: ['required', 'text:Separator']}},
                {ButtonGroupSeparator: {flags: ['optional', 'repeatable', 'single-liner']}},
                {Input: {flags: ['optional', 'repeatable']}},
                {Select: {flags: ['optional', 'repeatable']}},
                {DropdownMenu: {flags: ['optional', 'repeatable']}},
                {ButtonGroup: {flags: ['optional', 'repeatable']}},
            ],
        },
    },
];

export default createUiRules(structure, {propsScope: 'family'});
