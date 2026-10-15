import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Dialog: {
            flags: ['required', 'top-level', 'last-in-template', 'multi-liner-attributes'],
            attributeOrder: ['open', 'dismissible', 'processing', '@update:open'],
            attributes: {
                dismissible: ['required-if-bound:open', 'bound'],
                processing: ['required-if-bound:open', 'bound'],
                '@update:open': ['required-if-bound:open'],
            },
            children: [
                {DialogTrigger: {flags: ['forbidden']}},
                {
                    Group: {
                        flags: ['required', 'one-of'],
                        children: [
                            {
                                DialogContent: {
                                    flags: ['required'],
                                    children: [
                                        {
                                            DialogHeader: {
                                                flags: ['required'],
                                                children: [
                                                    {DialogTitle: {flags: ['required', 'comment-source', 'single-liner', 'non-empty']}},
                                                    {DialogDescription: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty']}},
                                                ],
                                            },
                                        },
                                        {BlankLine: {flags: ['required']}},
                                        {Form: {flags: ['optional', 'non-empty']}},
                                        {div: {flags: ['optional', 'repeatable']}},
                                        {BlankLine: {flags: ['required']}},
                                        {
                                            DialogFooter: {
                                                flags: ['optional', 'unordered'],
                                                children: [
                                                    {Comment: {flags: ['required']}},
                                                    {DialogClose: {flags: ['optional', 'repeatable', 'comment-source', 'non-empty'], attributes: {'as-child': ['required-if-descendant:Button']}}},
                                                    {Button: {flags: ['optional', 'repeatable']}},
                                                ],
                                            },
                                        },
                                    ],
                                },
                            },
                            {
                                DialogScrollContent: {
                                    flags: ['required'],
                                    children: [
                                        {
                                            DialogHeader: {
                                                flags: ['required'],
                                                children: [
                                                    {DialogTitle: {flags: ['required', 'comment-source', 'single-liner', 'non-empty']}},
                                                    {DialogDescription: {flags: ['optional', 'comment-source', 'single-liner', 'non-empty']}},
                                                ],
                                            },
                                        },
                                        {BlankLine: {flags: ['required']}},
                                        {Form: {flags: ['optional', 'non-empty']}},
                                        {div: {flags: ['optional', 'repeatable']}},
                                        {BlankLine: {flags: ['required']}},
                                        {
                                            DialogFooter: {
                                                flags: ['optional', 'unordered'],
                                                children: [
                                                    {Comment: {flags: ['required']}},
                                                    {DialogClose: {flags: ['optional', 'repeatable', 'comment-source', 'non-empty'], attributes: {'as-child': ['required-if-descendant:Button']}}},
                                                    {Button: {flags: ['optional', 'repeatable']}},
                                                ],
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        },
    },
];

export default createComponentRules(structure, {
    propsScope: 'family',
    forbiddenMessage: 'Do not use <{{ element }}>. Control <{{ root }}> with v-model:open or :open and @update:open; keep the opener outside <{{ root }}> and preserve its behavior.',
});
