import { readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import { parse, VisitorKeys } from "espree";

// Parse the files in one process. Never import a rule, a configuration or a script.
function references(source, path) {
    const tree = parse(source, {
        ecmaVersion: "latest",
        sourceType: path.endsWith(".cjs") ? "commonjs" : "module",
        loc: true,
    });
    const links = [];
    const packages = [];
    const loaders = new Set(["require"]);
    const externalLoaders = new Set();

    for (const statement of tree.body) {
        for (const declaration of statement.declarations ?? []) {
            if (declaration.init?.callee?.name !== "createRequire" || declaration.id.type !== "Identifier") {
                continue;
            }

            loaders.add(declaration.id.name);

            // Relative imports from plugin code resolve inside the plugin.
            if (declaration.init.arguments[0]?.type === "NewExpression") {
                externalLoaders.add(declaration.id.name);
            }
        }
    }

    function add(literal, loader) {
        const value = literal?.type === "TemplateLiteral" && !literal.expressions.length
            ? literal.quasis[0].value.cooked
            : literal?.value;

        if (typeof value !== "string" || !value || isBuiltin(value)) {
            return;
        }

        const line = literal.loc.start.line;

        if (/^(?:\.\.?\/|#)/u.test(value)) {
            if (!externalLoaders.has(loader)) {
                links.push([line, value, false]);
            }
        } else if (!/^(?:[./\\]|[a-z][a-z0-9+.-]*:)/iu.test(value)) {
            const name = value
                .split("/", value.startsWith("@") ? 2 : 1)
                .join("/");

            packages.push([line, name]);
        }
    }

    function visit(node) {
        if (!node) return;

        if (["ImportDeclaration", "ExportAllDeclaration", "ExportNamedDeclaration", "ImportExpression"].includes(node.type)) {
            add(node.source);
        } else if (node.type === "CallExpression") {
            const callee = node.callee;

            if (loaders.has(callee.name)) {
                add(node.arguments[0], callee.name);
            } else if (callee.property?.name === "resolve"
                && (callee.object.type === "MetaProperty" || loaders.has(callee.object.name))) {
                add(node.arguments[0], callee.object.name);
            }
        } else if (node.type === "NewExpression" && node.callee.name === "URL") {
            const [literal, base] = node.arguments;

            if (base?.object?.type === "MetaProperty" && base.property.name === "url"
                && typeof literal?.value === "string" && /^(?:\.\.?\/|#)/u.test(literal.value)) {
                links.push([literal.loc.start.line, literal.value, true]);
            }
        }

        for (const key of VisitorKeys[node.type]) {
            const child = node[key];

            if (Array.isArray(child)) {
                child.forEach(visit);
            } else {
                visit(child);
            }
        }
    }

    visit(tree);

    return {
        links: links,
        packages: packages,
    };
}

const files = {};

for (const path of JSON.parse(readFileSync(0, "utf8"))) {
    try {
        files[path] = references(readFileSync(path, "utf8"), path);
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;

        files[path] = {
            error: error.message,
            line: error.lineNumber,
        };
    }
}

process.stdout.write(JSON.stringify(files));
