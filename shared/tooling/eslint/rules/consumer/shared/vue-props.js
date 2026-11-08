import { findVariable, resolveImport, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';
import { isLineDirective } from '#eslint/rules/shared/comments.js';

const macroNames = new Set(['defineProps', 'withDefaults']);
const lineBreak = /[\r\n\u2028\u2029]/u;

export function propsMacroName(expression, sourceCode) {
    const callee = unwrapExpression(expression);

    if (callee?.type === 'Identifier' && macroNames.has(callee.name) && !findVariable(callee, sourceCode)?.defs.length) {
        return callee.name;
    }

    const binding = resolveImport(callee, sourceCode);

    return binding?.source === 'vue' && macroNames.has(binding.name) ? binding.name : null;
}

export function propsDeclaration(node) {
    const declaration = node.parent;

    return declaration?.type === 'VariableDeclarator' && declaration.init === node ? declaration : null;
}

export function propsType(node) {
    const types = node.typeArguments?.params ?? [];

    return types.length === 1 && types[0].type === 'TSTypeLiteral' ? types[0] : null;
}

// Plan whitespace changes between existing tokens. Preserve comment and literal
// contents, and leave physical-line directives for manual correction. Callers
// restrict collapsed spans to declaration prefixes or empty call delimiters.
export function propsWhitespaceEdits(sourceCode, first, last, whitespace) {
    const separate = lineBreak.test(whitespace);
    const tokens = [first, ...sourceCode.getTokensBetween(first, last, { includeComments: true }), last];
    const directives = sourceCode.getAllComments().some(function (comment) {
        return comment.loc.end.line >= first.loc.start.line - 1 && comment.loc.start.line <= last.loc.end.line
            && isLineDirective(comment);
    });

    if (directives || (!separate && tokens.some(function (token) {
        return token.type === 'Line' || token.loc.start.line !== token.loc.end.line;
    }))) {
        return null;
    }

    const edits = [];

    for (let index = 1; index < tokens.length; index++) {
        const range = [tokens[index - 1].range[1], tokens[index].range[0]];
        const gap = sourceCode.text.slice(...range);

        if (!/^\s*$/u.test(gap)) {
            return null;
        }

        if (lineBreak.test(gap) !== separate) {
            edits.push({ range: range, text: whitespace });
        }
    }

    return edits;
}

export function createVuePropsVisitor(context, handlers) {
    const sourceCode = context.sourceCode;
    const document = sourceCode.parserServices.getDocumentFragment?.();
    const scripts = document?.children.filter(function (node) {
        return node.type === 'VElement' && node.rawName === 'script' && node.endTag
            && node.startTag.attributes.some(function (attribute) {
                return !attribute.directive && attribute.key.name === 'setup';
            });
    }) ?? [];

    if (scripts.length === 0) {
        return {};
    }

    return {
        CallExpression(node) {
            if (!scripts.some(function (script) {
                return script.startTag.range[1] <= node.range[0] && node.range[1] <= script.endTag.range[0];
            })) {
                return;
            }

            const name = propsMacroName(node.callee, sourceCode);

            if (name === 'withDefaults') {
                handlers.withDefaults?.(node);
                return;
            }

            if (name !== 'defineProps') {
                return;
            }

            handlers.defineProps?.(node);
        },
    };
}
