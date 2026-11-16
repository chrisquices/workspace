
// Put an allowed subject immediately after its category and before the policy.
// Maintain the category-to-subject allowlist below. Multiword subjects such as
// code-regions are single values, matched longest first. An empty list permits
// no subjects for that category until approved values are added here.

import { ruleCategory } from '#eslint/rules-for-rules/eslint-rules-require-category-prefix-P1.js';
import { matchRulePrefix, ruleFilename } from '#eslint/helpers/rule-filename.js';

const subjectsByCategory = {
    js: ['arrays', 'classes', 'numbers', 'strings', 'types', 'exports', 'functions', 'ifs', 'imports', 'inertia-requests', 'interfaces', 'objects', 'statements'],
    vue: ['click-handlers', 'files', 'heads', 'props', 'scripts', 'styles', 'templates'],
    html: ['elements', 'opening-tags', 'closing-tags'],
    ui: [
        'accordions', 'alert-dialogs', 'alerts', 'aspect-ratios', 'attachments', 'avatars', 'badges', 'breadcrumbs',
        'bubbles', 'button-groups', 'buttons', 'calendars', 'captions', 'card-fans', 'cards', 'checkboxes', 'code-blocks',
        'collapsibles', 'comboboxes', 'commands', 'context-menus', 'date-pickers', 'dialogs', 'dot-loaders', 'drawers',
        'dropdown-menus', 'editables', 'emptys', 'fields', 'file-metadata-displays', 'forms', 'grids', 'hover-cards',
        'input-groups', 'input-otps', 'inputs', 'kbds', 'labels', 'links', 'markers', 'menubars', 'message-scrollers',
        'messages', 'middle-truncations', 'music-players', 'native-selects', 'navigation-menus', 'no-labels-in-forms',
        'no-native-labels', 'number-fields', 'overflow-groups', 'pages', 'pagination-controls', 'popovers', 'progress-bars',
        'radio-groups', 'range-calendars', 'require-fields-to-associate-labels-and-inputs', 'require-form-fields-to-have-ids',
        'resizable-panel-groups', 'scroll-areas', 'selects', 'separators', 'sheets', 'sidebars', 'skeletons', 'sliders',
        'spacers', 'spinners', 'steppers', 'switches', 'tables', 'tabs', 'tags-inputs', 'textareas', 'toggle-groups',
        'toggles', 'tooltips', 'trees', 'video-players',
    ],
    general: ['files', 'code-regions', 'comments', 'navigation'],
    eslint: ['rules'],
    'package-inertia-helper': ['forms'],
    'package-ui-engines': ['audio', 'canvas', 'draggable', 'droppable', 'dropzone', 'image', 'pdf', 'search', 'selection', 'video', 'virtualize'],
};

export function ruleSubject(name, category) {
    return matchRulePrefix(name.slice(category.length + 1), subjectsByCategory[category] ?? []);
}

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require an explicitly allowed subject after the longest matching category in every ESLint rule filename.' },
        schema: [],
        messages: {
            subject: 'Rename {{filename}} to put an allowed {{category}} subject immediately after its category and before require or ban. Allowed subjects are {{subjects}}. Hyphenated subjects such as code-regions count as one subject. Keep the category-to-subject allowlist in this rule file authoritative.',
        },
    },

    create(context) {
        return {
            Program() {
                const { filename, name } = ruleFilename(context.filename);
                const category = ruleCategory(name);

                if (category && !ruleSubject(name, category)) {
                    context.report({
                        loc: { line: 1, column: 0 },
                        messageId: 'subject',
                        data: {
                            filename: filename,
                            category: category,
                            subjects: subjectsByCategory[category]?.join(', ') || 'none configured for this category',
                        },
                    });
                }
            },
        };
    },
};
