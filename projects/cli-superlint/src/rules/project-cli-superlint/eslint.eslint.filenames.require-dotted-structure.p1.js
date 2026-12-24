// @description Use eslint.domain.subject.action.p<number>.js for rule filenames.
import { basename } from "node:path";

export default {
    meta: {
        type: "suggestion",
        description: "Use eslint.domain.subject.action.p<number>.js for rule filenames.",
        schema: [],
        messages: {
            invalid: "Rename {{filename}} using eslint.domain.subject.action.p<number>.js. Use lowercase kebab-case segments and preserve the rule priority.",
        },
    },

    create(context) {
        return {
            Program(node) {
                const name = basename(context.filename);
                const parts = name.split(".");
                const valid = parts.length === 6 && parts[5] === "js" && parts
                    .slice(0, 4)
                    .every(function (part) { return (/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(part)); }) && /^p\d+$/u.test(parts[4]);

                if (!valid) {
                    context.report({
                        node: node,
                        messageId: "invalid",
                        data: {
                            filename: name,
                        },
                    });
                }
            },
        };
    },
};
