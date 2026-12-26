import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { parse as parseCSS, walk } from "css-tree";
import { decodeHTMLAttribute } from "entities";
import { parse as parseJS, VisitorKeys } from "espree";

const documents = new WeakMap();

function styles(css, add, context = "stylesheet") {
    walk(
        parseCSS(css, {
            context: context,
            parseCustomProperty: true,
        }),
        function (node) {
            if (node.type === "Url" || (node.type === "String" && this.atrule?.name === "import")) {
                add(node.value);
            }
        },
    );
}

function literal(node) {
    if (node?.type === "Literal" && typeof node.value === "string") {
        return node.value;
    }

    if (node?.type === "TemplateLiteral" && !node.expressions.length) {
        return node.quasis[0].value.cooked;
    }
}

// Read static requests from the syntax tree. Never execute scripts from the page.
function scripts(code, add) {
    let tree;

    try {
        tree = parseJS(code, {
            ecmaVersion: "latest",
            sourceType: "module",
        });
    } catch {

        // Classic scripts may contain syntax that is invalid in strict mode.
        try {
            tree = parseJS(code, {
                ecmaVersion: "latest",
                sourceType: "script",
            });
        } catch {
            return; // Shared JavaScript linting reports source parse errors.
        }
    }

    function visit(node) {
        if (!node) return;

        if (node.type === "CallExpression" && (node.callee.name === "fetch"
            || node.callee.property?.name === "fetch")) {
            add(literal(node.arguments[0]), "fetch");
        }

        if (node.source && ["ImportDeclaration", "ImportExpression", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(node.type)) {
            add(literal(node.source), "script");
        }

        for (const key of VisitorKeys[node.type] ?? []) {
            const child = node[key];

            if (Array.isArray(child)) {
                child.forEach(visit);
            } else {
                visit(child);
            }
        }
    }

    visit(tree);
}

function decode(value) {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

function localAsset(root, base, value) {
    if (/^file:/i.test(value)) {
        return {
            outside: true,
        };
    }

    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) {
        return {};
    }

    const path = decode(value.split(/[?#]/, 1)[0]).replaceAll("\\", "/");

    if (!path) return {};

    const file = path.startsWith("/") ? resolve(root, "." + path) : resolve(base, path);

    if (!file.startsWith(root + sep)) {
        return {
            outside: true,
        };
    }

    try {
        const actual = realpathSync(file);

        if (!actual.startsWith(root + sep)) {
            return {
                outside: true,
            };
        }

        return statSync(actual).isFile() ? { file: actual } : { missing: true };
    } catch {
        return {
            missing: true,
        };
    }
}

function inspect(document, built) {
    const root = resolve("src");
    const ids = new Set();
    const references = [];
    const visited = new Set();
    const bindings = new Set();

    function record(node, value, kind = "asset", base = root) {
        const url = value?.trim();

        if (!url || /^data:/i.test(url)) return;

        if (kind === "link") {
            const [path, fragment] = url.split(/#(.*)/s);

            if (fragment && /^(?:\.?\/)?(?:index\.html)?(?:\?.*)?$/i.test(path)) {
                references.push({
                    node: node,
                    url: url,
                    anchor: decode(fragment),
                });
            }

            if (built || !path || path.startsWith("?") || path === "/" || path === "./") {
                return;
            }
        }

        if (url.startsWith("#")) return;

        const directory = kind === "fetch" ? root : base;
        const target = built ? {} : localAsset(root, directory, url);

        references.push({
            node: node,
            url: url,
            missing: target.missing,
            outside: target.outside,
        });

        const file = target.file;

        if (!file || visited.has(file)) return;

        if (kind === "style" || kind === "script" || (kind === "asset" && file.endsWith(".css"))) {
            visited.add(file);

            function add(item, type) { record(node, item, type, dirname(file)); }

            const content = readFileSync(file, "utf8");

            if (kind === "script") {
                scripts(content, add);
            } else {
                styles(content, add);
            }
        } else if (kind === "fetch" && file.endsWith(".json") && bindings.size) {
            visited.add(file);

            try {
                JSON.parse(
                    readFileSync(file, "utf8"),
                    function (key, item) {
                        if (bindings.has(key) && typeof item === "string") {
                            record(node, item);
                        }

                        return item;
                    },
                );
            } catch (error) {
                if (!(error instanceof SyntaxError)) {
                    throw error; // The data rule reports malformed JSON.
                }
            }
        }
    }

    function visit(node) {
        if (node.attributes && node.type !== "Doctype") {
            const tag = node.name?.toLowerCase();
            const attrs = new Map(node.attributes.map(function (a) { return ([a.key.value.toLowerCase(), decodeHTMLAttribute(a.value?.value ?? "")]); }));

            function add(url, kind) { record(node, url, kind); }

            if (attrs.has("id")) ids.add(attrs.get("id"));

            if (tag === "a" && attrs.has("name")) {
                ids.add(attrs.get("name"));
            }

            if (tag === "a" || tag === "area") {
                add(attrs.get("href"), "link");
            }

            if (tag === "image" || tag === "use") {
                add(attrs.get("href") || attrs.get("xlink:href"));
            }

            if (tag === "object") add(attrs.get("data"));

            if (tag === "meta" && /^(?:og|twitter):image(?::(?:url|src|secure_url))?$/i.test(attrs.get("property") || attrs.get("name"))) {
                add(attrs.get("content"));
            }

            if (tag === "link") {
                const rel = attrs
                    .get("rel")
                    ?.toLowerCase()
                    .split(/\s+/) ?? [];

                if (rel.includes("stylesheet")) {
                    add(attrs.get("href"), "style");
                } else if (rel.some(function (value) { return (["icon", "apple-touch-icon", "mask-icon", "preload", "modulepreload"].includes(value)); })) {
                    add(attrs.get("href"));
                }
            }

            add(attrs.get("src"), node.type === "ScriptTag" ? "script" : "asset");
            add(attrs.get("poster"));

            const srcset = attrs.get("srcset") || attrs.get("imagesrcset") || "";

            for (const match of srcset.matchAll(/(?:^|,)\s*(data:[^\s]+|[^\s,]+)/gi)) add(match[1].replace(/,$/, ""));

            if (attrs.has("style")) {
                styles(attrs.get("style"), add, "declarationList");
            }

            // Tailwind compiles arbitrary background URLs from the source classes.
            if (!built && attrs.has("class")) {
                for (const match of attrs
                    .get("class")
                    .matchAll(/\[(url\([^\]]+\))\]/gi)) {
                    styles(match[1], add, "value");
                }
            }

            if (node.type === "StyleTag" && node.value) {
                styles(node.value.value, add);
            }

            if (node.type === "ScriptTag" && node.value && !attrs.has("src") && /^(?:module|(?:application|text)\/(?:java|ecma)script)?$/i.test(attrs.get("type") || "")) {
                scripts(node.value.value, add);
            }
        }

        node.children?.forEach(visit);
    }

    // Collect bindings first so scripts may load JSON before the corresponding image tag.
    function collect(node) {
        for (const attr of node.attributes ?? []) {
            if (![":src", "x-bind:src"].includes(attr.key?.value)) {
                continue;
            }

            const binding = attr.value?.value?.trim();
            const field = binding?.match(/\.([\w$]+)$/);

            if (field) {
                bindings.add(field[1]);
            } else if (/^(['"]).*\1$/.test(binding)) {
                record(node, binding.slice(1, -1));
            }
        }

        node.children?.forEach(collect);
    }

    collect(document);
    visit(document);

    return {
        ids: ids,
        references: references,
    };
}

export function siteRule(file, description, message, invalid) {
    return {
        meta: {
            type: "problem",
            description: description,
            languages: ["html/html"],
            schema: [],
            messages: {
                invalid: message,
            },
        },

        create(context) {
            if (relative(process.cwd(), context.filename) !== file) {
                return {};
            }

            return {
                'Document:exit'(document) {
                    if (!documents.has(document)) {
                        documents.set(document, inspect(document, file === "dist/index.html"));
                    }

                    const { ids, references } = documents.get(document);

                    for (const ref of references) {
                        if (invalid(ref, ids)) {
                            context.report({
                                node: ref.node,
                                messageId: "invalid",
                                data: {
                                    url: ref.url,
                                },
                            });
                        }
                    }
                },
            };
        },
    };
}
