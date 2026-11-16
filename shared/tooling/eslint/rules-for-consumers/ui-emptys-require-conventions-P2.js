import createUiRules, {combineUiRules} from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Empty: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {
                    EmptyHeader: {
                        flags: ['required'],
                        children: [
                            {EmptyMedia: {flags: ['optional', 'multi-liner']}},
                            {EmptyTitle: {flags: ['required', 'comment-source', 'single-liner']}},
                            {EmptyDescription: {flags: ['optional', 'comment-source', 'single-liner']}},
                        ],
                    },
                },
                {BlankLine: {flags: ['required']}},
                {
                    EmptyContent: {
                        flags: ['optional'],
                        children: [
                            {Button: {flags: ['required', 'repeatable']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default combineUiRules(
    'Require Empty structure, family props, comments, spacing, and layout conventions.',
    createUiRules(structure, {propsScope: 'family'}),
);
