// @description Put a loop-dependent key on its template v-for owner, rather than relying on child keys.
import require_index from "eslint-plugin-vue/dist/utils/index.js";

const utils = require_index.default;

function isUsingIterationVar(vFor, vBindKey) {
    if (vBindKey.value == null) return false;

    const references = vBindKey.value.references;
    const variables = vFor.parent.parent.variables;

    return references.some(function (reference) { return (variables.some(function (variable) { return (variable.id.name === reference.id.name && variable.kind === "v-for"); })); });
}

export default {
    meta: {
        type: "problem",
        description: "Put a loop-dependent key on its template v-for owner, rather than relying on child keys.",
        schema: [],
        messages: {
            vForTemplateKeyPlacement: "`<template v-for>` requires a bound key that uses the loop variable on the template itself." + " Correct this violation while preserving comments, binding scope, and behavior.",
        },
    },

    create(context) {

        return utils.defineTemplateBodyVisitor(context, {
            'VElement[name=\'template\'] > VStartTag > VAttribute[directive=true][key.name.name=\'for\']'(node) {
                const template = node.parent.parent;
                const vBindKeyOnTemplate = utils.getDirective(template, "bind", "key");

                if (vBindKeyOnTemplate && isUsingIterationVar(node, vBindKeyOnTemplate)) {
                    return;
                }

                context.report({
                    node: vBindKeyOnTemplate ?? template.startTag,
                    messageId: "vForTemplateKeyPlacement",
                });
            },
        });
    },
};
