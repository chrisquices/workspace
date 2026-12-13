const minorWords = new Set("a an the and but or nor for so yet at by from in into is of on to with without".split(" "));

export function toTitleCase(text) {

    // Leave sentences, addresses and tooling directives alone. An ellipsis is
    // common on search placeholders and menu items that open another dialog.
    if (/(?:[!?]|(?<!\.)\.)(?:\s|$)|@|:\/\/|\w\.\w|^\s*(?:eslint\b|prettier-ignore\b|#?(?:end)?region\b)/iu.test(text)) {
        return text;
    }

    // Work on the authored text so entities and spacing survive the fix.
    const words = [...text.matchAll(/&(?:#\d+|#x[\da-f]+|[a-z]\w*);|[\p{L}\p{N}_]+(?:(?:['’]|&apos;|&#39;)[\p{L}\p{N}]+)*/giu)]
        .filter(function ([word]) { return (!word.startsWith("&")); });
    let result = "";
    let start = 0;

    for (const [index, match] of words.entries()) {
        const word = match[0];

        // Preserve acronyms, mixed-case names and identifiers such as iOS.
        if (/[\p{Lu}\d_]/u.test(word.slice(1))) continue;

        const minor = index > 0 && index < words.length - 1 && minorWords.has(word.toLowerCase());
        const replacement = minor ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1);

        result += text.slice(start, match.index) + replacement;
        start = match.index + word.length;
    }

    return result + text.slice(start);
}

export const titleCaseMessage = "Use Title Case for this label. Replace \"{{actual}}\" with \"{{expected}}\".";

export function checkTitleCase(context, node) {
    const raw = context.sourceCode.getText(node);
    const quoted = node.type === "VLiteral" && /^["']/u.test(raw);
    const actual = quoted ? raw.slice(1, -1) : raw;
    const expected = toTitleCase(actual);

    if (actual === expected) return;

    context.report({
        node: node,
        messageId: "titleCase",
        data: {
            actual: actual.trim(),
            expected: expected.trim(),
        },

        fix: function (fixer) { return (fixer.replaceText(node, quoted ? raw[0] + expected + raw[0] : expected)); },
    });
}
