import { createRequiredVueBlockRule } from '#eslint/rules/consumer/shared/vue-blocks.js';

const rule = createRequiredVueBlockRule('template');

export default {
    ...rule,
    meta: {
        ...rule.meta,
        description: 'Include a top-level <template> block in every consumer Vue file, even when empty.',
        includeInReadme: false,
    },
};
