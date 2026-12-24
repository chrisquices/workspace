// @description Close regions with standalone lowercase endregion comments without titles or dashes.
// Normalize complete standalone closing comments. Preserve the comment syntax
// and indentation. Inline or multiline markers require a manual layout change.

import { cssStyleMessages } from "#eslint/for-each-vue-style-block.js";
import { createCodeRegionVisitor } from "#eslint/create-code-region-visitor.js";

export default {
    meta: {
        type: "layout",
        description: "Close regions with standalone lowercase endregion comments without titles or dashes.",
        fixable: "code",
        schema: [],
        messages: {
            invalidCss: cssStyleMessages.invalidCss,
            format: "Close the region with a standalone {{example}} comment. Use lowercase endregion with the correct comment delimiters and no title or dash padding. Reposition inline or multiline markers manually while preserving neighboring code.",
        },
    },

    create(context) {
        return createCodeRegionVisitor(
            context,
            function (regions) {
                for (const region of regions) {
                    const example = `${region.opening} endregion${region.ending}`;

                    if (!region.isOpening && (!region.standalone || region.raw !== example)) {
                        context.report({
                            loc: region.comment.loc,
                            messageId: "format",
                            data: {
                                example: example,
                            },

                            fix(fixer) {
                                return region.standalone && /^#?endregion[\s-]*$/iu.test(region.body) ? fixer.replaceTextRange(region.comment.range, example) : null;
                            },
                        });
                    }
                }
            },
        );
    },
};
