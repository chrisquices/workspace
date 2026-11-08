import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        NavigationMenu: {
            flags: ['required'],
            children: [
                {
                    NavigationMenuList: {
                        flags: ['required'],
                        children: [
                            {NavigationMenuItem: {flags: ['required', 'repeatable', 'non-empty']}},
                            {NavigationMenuIndicator: {flags: ['optional', 'single-liner']}},
                        ],
                    },
                },
                {NavigationMenuViewport: {flags: ['optional', 'single-liner']}},
            ],
        },
    },
];

export const itemStructure = [
    {
        NavigationMenuItem: {
            flags: ['required', 'non-empty'],
            children: [
                {NavigationMenuTrigger: {flags: ['optional', 'comment-source', 'non-empty']}},
                {NavigationMenuLink: {flags: ['optional', 'comment-source', 'non-empty']}},
                {NavigationMenuContent: {flags: ['optional', 'non-empty']}},
            ],
        },
    },
];

export default {
    ...createComponentRules(structure),
    ...createComponentRules(itemStructure),
};
