import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Link: {
        flags: ['required', 'single-liner-attributes'],
        attributes: {
            href: ['required', 'non-empty'],
        },
    }},
];

export default createUiRules(structure);
