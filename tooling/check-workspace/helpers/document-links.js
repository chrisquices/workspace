import { readFileSync } from "node:fs";
import { marked } from "marked";

// Read Markdown as tokens so that examples in code spans and fenced blocks stay literal.
function inspect(path) {
    const source = readFileSync(path, "utf8").replace(/\r\n?/gu, "\n");
    const lines = [];
    const html = [];
    let offset = 0;
    let line = 1;

    for (const block of marked.lexer(source)) {
        const start = source.indexOf(block.raw, offset);

        if (start >= offset) {
            line += source
                .slice(offset, start)
                .split("\n").length - 1;
            offset = start + block.raw.length;
        }

        let cursor = 0;

        marked.walkTokens(
            [block],
            function (token) {
                if (!["link", "image", "def", "html"].includes(token.type)) {
                    return;
                }

                const index = block.raw.indexOf(token.raw, cursor);
                const number = line + block.raw
                    .slice(0, Math.max(index, 0))
                    .split("\n").length - 1;

                if (index >= 0) {
                    cursor = index + token.raw.length;
                }

                if (token.type === "html") {
                    html.push([number, token.raw]);
                } else {
                    lines.push(number);
                }
            },
        );

        line += block.raw.split("\n").length - 1;
    }

    return {
        lines: lines,
        html: html,
    };
}

const paths = JSON.parse(readFileSync(0, "utf8"));

process.stdout.write(JSON.stringify(Object.fromEntries(paths.map(function (path) { return ([path, inspect(path)]); }))));
