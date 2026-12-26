import { CssSyntaxError, parse } from "postcss";
import { forEachVueStyleBlock, visitStyleBlock } from "#eslint/for-each-vue-style-block.js";
import { hasMarkupChildren } from "#eslint/lint-embedded-scripts.js";

export { cssStyleMessages } from "#eslint/for-each-vue-style-block.js";

// ESLint visits the document once. The six rules walk the same PostCSS tree.
export const cssParser = {
    parseForESLint(text, options) {
        let root;

        try {
            root = parse(text, {
                from: options.filePath,
                map: false,
            });
        } catch (error) {
            if (error instanceof CssSyntaxError) {
                error.lineNumber = error.line;
            }

            throw error;
        }

        const { line, column } = root.source.end;

        return {
            ast: {
                type: "Program",
                sourceType: "script",
                body: [],
                tokens: [],
                comments: [],
                range: [0, text.length],
                loc: {
                    start: {
                        line: 1,
                        column: 0,
                    },
                    end: {
                        line: line,
                        column: column - 1,
                    },
                },
            },
            services: {
                stylesheet: root,
            },
        };
    },
};

function htmlStyles(context, node, visit) {
    if (node.type === "StyleTag" && node.value && node.close) {
        const attributes = new Map(node.attributes.map(function (attr) {
            return [
                attr.key.value.toLowerCase(),
                attr.value?.value
                    .trim()
                    .toLowerCase(),
            ];
        }));
        const type = attributes
            .get("type")
            ?.split(";")[0]
            .trim();
        const language = attributes.get("lang");

        if ((type && type !== "text/css") || (language && language !== "css" && language !== "postcss")) {
            return;
        }

        const [start, end] = node.value.range;
        const line = context.sourceCode.lines[node.loc.start.line - 1];
        const indent = line.match(/^[ \t]*/u)[0] + "    ";

        visitStyleBlock(context, node, start, end, indent, visit);
    }

    if (hasMarkupChildren(node)) {
        for (const child of node.children) {
            htmlStyles(context, child, visit);
        }
    }
}

export function forEachStylesheet(context, visit) {
    const source = context.sourceCode;

    if (source.parserServices?.stylesheet) {
        visit({
            root: source.parserServices.stylesheet,
            offset: 0,
            indent: "",
        });
    } else if (context.filename.endsWith(".html")) {
        htmlStyles(context, source.ast.body[0], visit);
    } else {
        forEachVueStyleBlock(context, visit);
    }
}
