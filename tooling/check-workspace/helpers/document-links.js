import { readFileSync } from "node:fs";
import { decodeHTMLStrict } from "entities";
import GithubSlugger from "github-slugger";
import { marked, Parser } from "marked";

// Build IDs from the visible heading text, without formatting, HTML tags or images.
const parser = new Parser();

parser.textRenderer.html = function () { return ""; };
parser.textRenderer.image = function () { return ""; };
parser.textRenderer.text = function (token) { return decodeHTMLStrict(token.text); };

// Read Markdown as tokens so that examples in code spans and fenced blocks stay literal.
function inspect(path) {
    let source = readFileSync(path, "utf8").replace(/\r\n?/gu, "\n");
    const slugger = new GithubSlugger();
    const anchors = [];
    const links = [];
    const lines = [];
    const html = [];
    let offset = 0;
    let line = 1;

    if (path.endsWith("/SKILL.md")) {

        // Front matter is metadata. Preserve its line numbers for diagnostics.
        source = source.replace(
            /^---\n[\s\S]*?\n---(?:\n|$)/u,
            function (header) {
                return header.replace(/[^\n]/gu, "");
            },
        );
    }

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
                if (token.type === "heading") {
                    const text = parser.parseInline(token.tokens, parser.textRenderer);

                    anchors.push(slugger.slug(text.trim()));

                    return;
                }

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

                    if (token.type === "link" && token.href.includes("#")) {
                        links.push([number, token.href]);
                    }
                }
            },
        );

        line += block.raw.split("\n").length - 1;
    }

    return {
        anchors: anchors,
        links: links,
        lines: lines,
        html: html,
    };
}

const paths = JSON.parse(readFileSync(0, "utf8"));

process.stdout.write(JSON.stringify(Object.fromEntries(paths.map(function (path) { return ([path, inspect(path)]); }))));
