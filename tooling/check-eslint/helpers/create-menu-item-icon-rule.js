import { readComponentLabel } from "#eslint/helpers/get-component-label.js";
import { readLeadingLucideIcon } from "#eslint/helpers/read-leading-lucide-icon.js";
import { matchesVueComponentName } from "#eslint/helpers/matches-vue-component-name.js";

export function createMenuItemIconRule(name) {
    return {
        meta: {
            messages: {
                leadingMenuIcon: "Place a self-closing icon imported from @lucide/vue first inside <{{name}}>. Choose an icon for the action and keep it present whenever the item renders.",
                menuIconLabel: "Place a direct <span> containing the static action label immediately after the icon inside <{{name}}>.",
            },
        },

        create(context) {
            const source = context.sourceCode;

            if (!source.parserServices.defineTemplateBodyVisitor) {
                return {};
            }

            return source.parserServices.defineTemplateBodyVisitor({
                VElement(node) {
                    if (!matchesVueComponentName(node, name)) {
                        return;
                    }

                    const leading = readLeadingLucideIcon(node, source);

                    if (!leading) {
                        context.report({
                            node: node.startTag,
                            messageId: "leadingMenuIcon",
                            data: {
                                name: name,
                            },
                        });

                        return;
                    }

                    const label = readComponentLabel(source, node);

                    if (!label.text || label.node !== leading.next) {
                        context.report({
                            node: node.startTag,
                            messageId: "menuIconLabel",
                            data: {
                                name: name,
                            },
                        });
                    }
                },
            });
        },
    };
}
