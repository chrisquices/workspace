import { readFileSync } from "node:fs";
import { parse, VisitorKeys } from "espree";

// Parse the files in one process. Never import a rule, a configuration or a script.
function references(source, path) {
    const tree = parse(source, {
        ecmaVersion: "latest",
        sourceType: path.endsWith(".cjs") ? "commonjs" : "module",
        loc: true,
    });
    const links = [];

    // Some rules create a require function relative to an installed plugin.
    const usesExternalRequire = tree.body.some(function (statement) {
        return (statement.declarations?.some(
            function (declaration) {
                return (declaration.id.name === "require" && declaration.init?.callee?.name === "createRequire"
                    && declaration.init.arguments[0]?.type === "NewExpression");
            },
        ));
    });

    function add(literal, allowDirectory = false) {
        const value = literal?.value;

        if (typeof value === "string" && /^(?:\.\.?\/|#)/u.test(value)) {
            links.push([literal.loc.start.line, value, allowDirectory]);
        }
    }

    function visit(node) {
        if (!node) return;

        if (["ImportDeclaration", "ExportAllDeclaration", "ExportNamedDeclaration", "ImportExpression"].includes(node.type)) {
            add(node.source);
        } else if (node.type === "CallExpression") {
            const callee = node.callee;

            if (callee.object?.type === "MetaProperty" && callee.property.name === "resolve") {
                add(node.arguments[0]);
            }

            if (!usesExternalRequire && callee.name === "require") {
                add(node.arguments[0]);
            }
        } else if (node.type === "NewExpression" && node.callee.name === "URL") {
            const base = node.arguments[1];

            if (base?.object?.type === "MetaProperty" && base.property.name === "url") {
                add(node.arguments[0], true);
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

    return links;
}

const files = {};

for (const path of JSON.parse(readFileSync(0, "utf8"))) {
    try {
        files[path] = {
            links: references(readFileSync(path, "utf8"), path),
        };
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;

        files[path] = {
            error: error.message,
            line: error.lineNumber,
        };
    }
}

process.stdout.write(JSON.stringify(files));
