import { combineUiRules as combineUiChecks } from "#eslint/helpers/combine-ui-rules.js";

import createComponentRules from "#eslint/helpers/create-component-rules.js";
import { combineUiRules } from "#eslint/helpers/combine-ui-rules.js";
import { getStaticTemplateValue } from "#eslint/helpers/get-static-template-value.js";
import { getVueAttributeBindings } from "#eslint/helpers/get-vue-attribute-bindings.js";
import { matchesVueComponentName } from "#eslint/helpers/matches-vue-component-name.js";
import { readLeadingLucideIcon } from "#eslint/helpers/read-leading-lucide-icon.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "title-case"],
        },
    },
    {
        AlertDialog: {
            flags: ["required", "top-level", "last-in-template", "multi-liner-attributes", "blank-line-after-if-next-sibling"],
            attributes: {
                'dismissible': ["required-if-bound:open", "bound"],
                'processing': ["required-if-bound:open", "bound"],
                '@update:open': ["required-if-bound:open"],
            },
            children: [
                {
                    AlertDialogContent: {
                        flags: ["required"],
                        children: [
                            {
                                AlertDialogHeader: {
                                    flags: ["required"],
                                    children: [
                                        {
                                            AlertDialogIcon: {
                                                flags: ["optional"],
                                            },
                                        },
                                        {
                                            AlertDialogTitle: {
                                                flags: ["required", "title-case", "comment-source", "single-liner:unless-child-elements"],
                                            },
                                        },
                                        {
                                            AlertDialogDescription: {
                                                flags: ["required", "comment-source", "single-liner"],
                                            },
                                        },
                                    ],
                                },
                            },
                            {
                                BlankLine: {
                                    flags: ["required"],
                                },
                            },
                            {
                                AlertDialogFooter: {
                                    flags: ["required"],
                                    children: [
                                        {
                                            Comment: {
                                                flags: ["required", "title-case"],
                                            },
                                        },
                                        {
                                            AlertDialogAction: {
                                                flags: ["required", "title-case", "comment-source"],
                                            },
                                        },
                                        {
                                            Comment: {
                                                flags: ["optional", "title-case"],
                                            },
                                        },
                                        {
                                            AlertDialogCancel: {
                                                flags: ["optional", "title-case", "comment-source"],
                                                attributes: {
                                                    'as-child': ["required-if-descendant:Button"],
                                                },
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        },
    },
];

const destructiveKeyword = /delete|remove|empty/iu;

function hasDestructiveText(node) {
    if (node.type === "VText") {
        return destructiveKeyword.test(node.value);
    }

    if (node.type === "VExpressionContainer") {
        const value = getStaticTemplateValue(node.expression, new Set());

        return typeof value === "string" && destructiveKeyword.test(value);
    }

    return node.type === "VElement" && node.children.some(hasDestructiveText);
}

function requireDestructiveVariant(context, action) {
    const bindings = getVueAttributeBindings(context.sourceCode, action);

    if (!bindings) return;

    const variant = bindings.attributes.get("variant");

    if (variant?.value === "destructive") return;

    context.report({
        node: variant?.node ?? action.startTag,
        messageId: "destructiveActionVariant",

        fix(fixer) {
            if (bindings.uncertain) return null;

            const text = "variant=\"destructive\"";

            if (variant) {
                if (variant.node.type !== "VAttribute" || variant.node.directive) {
                    return null;
                }

                return fixer.replaceText(variant.node, text);
            }

            const asChild = bindings.attributes.get("asChild")?.node;

            if (asChild?.type === "VAttribute") {
                return fixer.insertTextAfter(asChild, ` ${text}`);
            }

            const start = action.startTag.range[0];

            return fixer.insertTextAfterRange([start, start + action.rawName.length + 1], ` ${text}`);
        },
    });
}

const uiRuleOrChecks = combineUiRules(
    "Require AlertDialog structure, props, attributes, comments, placement, spacing, and layout conventions.",
    {
        ...createComponentRules(structure, {
            forbiddenMessage: "Do not use <{{ element }}>. Control <{{ root }}> with v-model:open or :open and @update:open; keep the opener outside <{{ root }}> and preserve its behavior.",
        }),
        'action-buttons': {
            meta: {
                fixable: "code",
                messages: {
                    leadingActionIcon: "Add a Lucide icon as the first child of <Button> inside <AlertDialogAction>.",
                    destructiveActionVariant: "Set variant=\"destructive\" on <AlertDialogAction> because its button label contains a destructive action keyword.",
                },
            },

            create(context) {
                const source = context.sourceCode;

                if (!source.parserServices.defineTemplateBodyVisitor) {
                    return {};
                }

                const destructiveActions = new WeakSet();

                return source.parserServices.defineTemplateBodyVisitor({
                    VElement(node) {
                        if (!matchesVueComponentName(node, "Button")) {
                            return;
                        }

                        for (let parent = node.parent; parent?.type === "VElement"; parent = parent.parent) {
                            if (matchesVueComponentName(parent, "AlertDialogCancel") || matchesVueComponentName(parent, "AlertDialog")) {
                                return;
                            }

                            if (!matchesVueComponentName(parent, "AlertDialogAction")) {
                                continue;
                            }

                            if (!readLeadingLucideIcon(node, source)) {
                                context.report({
                                    node: node.startTag,
                                    messageId: "leadingActionIcon",
                                });
                            }

                            if (!destructiveActions.has(parent) && hasDestructiveText(node)) {
                                destructiveActions.add(parent);
                                requireDestructiveVariant(context, parent);
                            }

                            return;
                        }
                    },
                });
            },
        },
    },
);

const uiRule = uiRuleOrChecks.meta ? uiRuleOrChecks : combineUiChecks("Follow the alert-dialogs UI component structure and usage conventions.", uiRuleOrChecks);

export default {
    ...uiRule,
    meta: {
        ...uiRule.meta,
        description: "Follow the alert-dialogs UI component structure and usage conventions.",
        includeInReadme: true,
    },
};
