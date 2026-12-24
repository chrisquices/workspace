import { parseForESLint } from "@html-eslint/parser";

const rawText = new Set(["textarea", "title", "style", "iframe", "xmp", "noembed", "noscript", "plaintext"]);
const javascript = /^(?:module|(?:application|text)\/(?:x-)?(?:java|ecma)script|text\/(?:jscript|livescript))$/i;

function* scriptTags(nodes) {
    for (const node of nodes) {
        if (node.type === "ScriptTag") {
            const attributes = new Map(node.attributes.map(function (a) { return ([a.key.value.toLowerCase(), a.value?.value]); }));
            const type = attributes
                .get("type")
                ?.split(";")[0]
                .trim() || "";

            if (attributes.has("src") || (type && !javascript.test(type))) {
                continue;
            }

            yield {
                node: node,
                module: type.toLowerCase() === "module",
            };
        } else if (node.children && !rawText.has(node.name?.toLowerCase())) {
            yield* scriptTags(node.children);
        }
    }
}

function blank(text) {
    return text.replace(/[^\r\n]/g, " ");
}

function maskBlade(code) {
    return code
        .replace(/\{\{--[\s\S]*?--\}\}|@php\b(?!\s*\()[\s\S]*?@endphp\b/g, blank)
        .replace(/^[ \t]*@(?:if|elseif|unless|isset|empty|foreach|forelse|for|while)\s*\(.*\)[ \t]*\r?$|^[ \t]*@(?:else|empty|end(?:if|unless|isset|empty|foreach|forelse|for|while))[ \t]*\r?$/gm, blank)
        .replace(/\{\{[\s\S]*?\}\}|\{!![\s\S]*?!!\}|<\?[\s\S]*?\?>|@(?:js|json)\([^()\n]*\)/g,
            function (text) { return ("bladeValue" + text.replace(/[^\r\n]/g, "")); });
}

export async function lintEmbeddedScripts(path, source, lint) {
    const blade = path.endsWith(".blade.php");

    // Keep offsets stable and never treat scripts inside Blade comments or PHP as markup.
    const markup = blade
        ? source.replace(/\{\{--[\s\S]*?--\}\}|<\?[\s\S]*?\?>|@php\b(?!\s*\()[\s\S]*?@endphp\b/g,
                blank)
        : source;
    const { ast } = parseForESLint(markup);
    const messages = [];
    let output = "";
    let cursor = 0;
    let lineShift = 0;

    for (const { node, module } of scriptTags(ast.body)) {
        const start = node.openEnd.range[1];
        const end = node.close?.range[0];

        if (end === undefined) {
            messages.push({
                fatal: true,
                line: node.loc.start.line,
                message: "Missing closing </script> tag.",
            });

            continue;
        }

        const body = source.slice(start, end);

        if (!body.trim()) continue;

        const leading = body.match(/^\s*/)[0];
        const indent = leading.match(/[ \t]*$/)[0];
        const trailing = body.match(/\s*$/)[0];
        const lines = body
            .trim()
            .split("\n");
        const base = lines
            .slice(1)
            .every(function (line) { return (!line.trim() || line.startsWith(indent)); })
            ? indent
            : "";
        const code = lines
            .map(function (line, i) { return (i && line.startsWith(base) ? line.slice(base.length) : line); })
            .join("\n");
        const dynamic = blade && /\{\{|\{!!|<\?|@[a-z]\w*\b(?![/-])/i.test(code);
        const input = dynamic ? maskBlade(code) : code;

        // Reindenting a multiline string can change its value.
        const literal = lines.length > 1 && (body.includes("`") || /\\\r?\n/.test(body));
        const result = await lint(path + (module ? ".inline.mjs" : ".inline.js"), input, !dynamic && !literal);
        let replacement = body;

        if (!result.fatalErrorCount && result.source !== input) {
            const fixed = result.source.replace(/\n(?=[^\r\n])/g, "\n" + base);

            if (/<\/script(?=[\s/>])/i.test(fixed)) {
                messages.push({
                    fatal: true,
                    line: node.loc.start.line,
                    message: "Unsafe closing script tag in proposed fix.",
                });
            } else {
                replacement = leading + fixed + trailing;
            }
        }

        output += source.slice(cursor, start);
        const offset = node.openEnd.loc.end.line - 1 + lineShift + (leading.match(/\r\n|[\n\r]/g)?.length ?? 0);

        lineShift += replacement.split("\n").length - body.split("\n").length;

        for (const message of result.messages) {
            messages.push(Object.assign({}, message, {
                line: offset + (message.line ?? 1),
            }));
        }

        output += replacement;
        cursor = end;
    }

    return {
        source: output + source.slice(cursor),
        messages: messages,
    };
}
