import { isImportedLucideIcon } from "#eslint/helpers/is-imported-lucide-icon.js";

export function readLeadingLucideIcon(node, source) {
    const [icon, next] = node.children.filter(function (child) {
        return (child.type !== "VComment" && child.type !== "VHTMLComment"
            && (child.type !== "VText" || child.value.trim()));
    });

    if (icon?.type !== "VElement" || !icon.startTag.selfClosing
        || !isImportedLucideIcon(icon, source, "@lucide/vue")
        || icon.startTag.attributes.some(function (attr) { return (attr.directive && ["if", "else-if", "else", "for", "show"].includes(attr.key.name.name)); })) {
        return null;
    }

    return {
        icon: icon,
        next: next,
    };
}
