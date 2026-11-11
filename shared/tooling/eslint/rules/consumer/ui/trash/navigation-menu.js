import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        NavigationMenu: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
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
    ...createUiRules(structure),
    ...createUiRules(itemStructure),
};
