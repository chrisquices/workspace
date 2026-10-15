import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Accordion: {
            flags: ['required'],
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

export default createComponentRules(structure);
