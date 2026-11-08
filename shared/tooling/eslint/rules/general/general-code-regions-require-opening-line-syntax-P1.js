import { codeRegionMessages, createCodeRegionVisitor } from '#eslint/rules/shared/code-regions.js';

export default {
    meta: {
        type: 'layout',
        docs: { description: 'Require standalone region opening lines with the lowercase region keyword, three leading dashes, a meaningful title, and trailing dash padding.' },
        schema: [],
        messages: {
            ...codeRegionMessages,
            format: 'Use a standalone region opening with this syntax {{example}}. Keep lowercase region, exactly three dashes before a meaningful title, trailing dashes after it, and the correct comment delimiters.',
        },
    },

    create(context) {
        return createCodeRegionVisitor(context, function (regions) {
            for (const region of regions) {
                if (region.isOpening && (!region.standalone || !region.banner || region.raw !== region.canonicalText)) {
                    context.report({
                        loc: region.comment.loc,
                        messageId: 'format',
                        data: { example: `${region.opening} region --- Meaningful Name ---${region.ending}` },
                    });
                }
            }
        });
    },
};
