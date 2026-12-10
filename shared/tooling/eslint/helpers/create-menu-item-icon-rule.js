import { readComponentLabel } from '#eslint/helpers/get-component-label.js';
import { isImportedLucideIcon } from '#eslint/helpers/is-imported-lucide-icon.js';
import { matchesVueComponentName } from '#eslint/helpers/matches-vue-component-name.js';

export function createMenuItemIconRule(name) {
    return {
        meta: {
            messages: {
                leadingMenuIcon: 'Place a self-closing icon imported from @lucide/vue first inside <{{name}}>. Choose an icon for the action and keep it present whenever the item renders.',
                menuIconLabel: 'Place a direct <span> containing the static action label immediately after the icon inside <{{name}}>.',
            },
        },
        create(context) {
            const source = context.sourceCode;
            if (!source.parserServices.defineTemplateBodyVisitor) return {};
            return source.parserServices.defineTemplateBodyVisitor({
                VElement(node) {
                    if (!matchesVueComponentName(node, name)) return;
                    const [icon, span] = node.children.filter((child) => child.type !== 'VComment' && child.type !== 'VHTMLComment'
                        && (child.type !== 'VText' || child.value.trim()));
                    if (icon?.type !== 'VElement' || !icon.startTag.selfClosing
                        || !isImportedLucideIcon(icon, source, '@lucide/vue')
                        || icon.startTag.attributes.some((attr) => attr.directive && ['if', 'else-if', 'else', 'for', 'show'].includes(attr.key.name.name))) {
                        context.report({ node: node.startTag, messageId: 'leadingMenuIcon', data: { name } });
                        return;
                    }
                    const label = readComponentLabel(source, node);
                    if (!label.text || label.node !== span) {
                        context.report({ node: node.startTag, messageId: 'menuIconLabel', data: { name } });
                    }
                },
            });
        },
    };
}
