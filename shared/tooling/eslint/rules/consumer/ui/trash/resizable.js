import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        ResizablePanelGroup: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {Comment: {flags: ['required']}},
                {ResizablePanel: {flags: ['required', 'non-empty']}},
                {
                    Group: {
                        flags: ['required', 'repeatable'],
                        children: [
                            {Comment: {flags: ['required', 'text:Handle']}},
                            {ResizableHandle: {flags: ['required', 'single-liner']}},
                            {ResizablePanel: {flags: ['required', 'non-empty']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default createUiRules(structure);
