import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Accordion: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {
                    AccordionItem: {
                        flags: ['required', 'repeatable'],
                        children: [
                            {AccordionTrigger: {flags: ['required', 'comment-source', 'single-liner']}},
                            {BlankLine: {flags: ['required']}},
                            {AccordionContent: {flags: ['required']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default createUiRules(structure);
