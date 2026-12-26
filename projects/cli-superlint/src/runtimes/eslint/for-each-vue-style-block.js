import { CssSyntaxError, parse } from "postcss";

const parsed = new WeakMap();

export const cssStyleMessages = {
    invalidCss: "Unable to format this <style> block because its CSS syntax is invalid. {{reason}}. Correct the syntax and rerun ESLint.",
};

// Both Vue and HTML share one PostCSS result per element, including parse errors.
export function visitStyleBlock(context, style, start, end, indent, visit) {
    if (parsed.has(style)) {
        const block = parsed.get(style);

        if (block) visit(block);

        return;
    }

    const source = context.sourceCode;
    const content = source.text.slice(start, end);
    let root;

    try {
        root = parse(content, {
            from: context.filename,
            map: false,
        });
    } catch (error) {
        if (!(error instanceof CssSyntaxError)) {
            throw error;
        }

        parsed.set(style, null);
        context.report({
            loc: source.getLocFromIndex(start + (error.input?.offset ?? 0)),
            messageId: "invalidCss",
            data: {
                reason: error.reason,
            },
        });

        return;
    }

    // PostCSS strips a leading BOM before assigning node offsets.
    const block = {
        root: root,
        offset: start + (root.source.input.hasBOM ? 1 : 0),
        indent: indent,
    };

    parsed.set(style, block);
    visit(block);
}

export function forEachVueStyleBlock(context, visit) {
    const document = context.sourceCode.parserServices.getDocumentFragment?.();

    if (!document) return;

    for (const style of document.children) {
        if (style.type !== "VElement" || style.rawName !== "style" || !style.endTag) {
            continue;
        }

        const language = style.startTag.attributes.find(function (attribute) {
            return !attribute.directive && attribute.key.name === "lang";
        })?.value?.value;

        if (language && language !== "css" && language !== "postcss") {
            continue;
        }

        visitStyleBlock(context, style, style.startTag.range[1], style.endTag.range[0], "", visit);
    }
}
