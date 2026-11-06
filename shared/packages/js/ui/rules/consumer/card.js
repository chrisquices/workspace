import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Card: {
            flags: ['required', 'multi-liner', 'single-liner-attributes'],
            children: [
                {
                    CardHeader: {
                        flags: ['required', 'multi-liner'],
                        children: [
                            {CardTitle: {flags: ['required', 'comment-source', 'single-liner:unless-child-elements', 'non-empty']}},
                            {CardDescription: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty']}},
                            {CardAction: {flags: ['optional', 'non-empty', 'multi-liner']}},
                        ],
                    },
                },
                {BlankLine: {flags: ['required']}},
                {CardContent: {flags: ['required', 'non-empty']}},
                {BlankLine: {flags: ['required']}},
                {CardFooter: {flags: ['optional', 'non-empty']}},
            ],
        },
    },
];

export default createComponentRules(structure);
