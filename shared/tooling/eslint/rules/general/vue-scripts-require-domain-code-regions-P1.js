// Every non-exempt top-level statement must fit entirely inside a named,
// balanced region in the same Vue script block. Wrapping a complete statement
// also covers its nested code; markers inside a function cannot cover its owner.
// Imports, type aliases, interfaces, and a sole const props initialized by the props macros
// in script setup may remain outside. Comments are handled by the region rules.
// Domain membership and names require judgment, so no regions are invented or
// code moved automatically. A region can own several related reactive objects.

import { codeRegionMessages, createCodeRegionVisitor } from '#eslint/rules/shared/code-regions.js';
import { unwrapExpression } from '#eslint/rules/shared/import-bindings.js';
import { propsMacroName } from '#eslint/rules/consumer/shared/vue-props.js';

function isExempt(statement, script, sourceCode) {
    const node = ['ExportNamedDeclaration', 'ExportDefaultDeclaration'].includes(statement.type)
        ? statement.declaration : statement;
    if (!node) return false;
    if (['ImportDeclaration', 'TSImportEqualsDeclaration', 'TSTypeAliasDeclaration', 'TSInterfaceDeclaration'].includes(node.type)) return true;
    if (node.type !== 'VariableDeclaration' || node.kind !== 'const' || node.declarations.length !== 1) return false;
    if (!script.startTag.attributes.some((attribute) => !attribute.directive && attribute.key.name === 'setup')) return false;

    const declaration = node.declarations[0];
    if (declaration.id.type !== 'Identifier' || declaration.id.name !== 'props') return false;

    const init = unwrapExpression(declaration.init);
    if (init?.type !== 'CallExpression') return false;
    const macro = propsMacroName(init.callee, sourceCode);
    if (macro === 'defineProps') return true;
    const argument = unwrapExpression(init.arguments[0]);
    return macro === 'withDefaults' && argument?.type === 'CallExpression'
        && propsMacroName(argument.callee, sourceCode) === 'defineProps';
}

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require Vue script code inside named domain regions, except imports, type aliases, interfaces, and top-level const props declarations. Domain ownership must be chosen manually.' },
        schema: [],
        messages: {
            ...codeRegionMessages,
            region: 'Place this complete statement inside the named code region for its domain, with matching region and endregion comments in this script block. Keep related reactive objects, methods, computed values, and supporting code together. Only imports, type aliases, interfaces, and top-level const props declarations may remain outside. App type aliases and interfaces must live in a types folder under the consumer placement rule. Choose the domain manually; preserve initialization order, scope, comments, and behavior.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const document = sourceCode.parserServices.getDocumentFragment?.();
        if (!document) return {};

        const scripts = document.children.filter((node) => node.type === 'VElement' && node.rawName === 'script');
        const markers = new Map(scripts.map((script) => [script, []]));
        function inside(script, node) {
            return script.startTag.range[1] <= node.range[0]
                && node.range[1] <= (script.endTag?.range[0] ?? script.range[1]);
        }

        const visitor = createCodeRegionVisitor(context, (regions) => {
            for (const script of scripts) {
                markers.get(script).push(...regions.filter((region) => inside(script, region.comment)));
            }
        });

        return {
            ...visitor,
            'Program:exit'(program) {
                visitor['Program:exit']?.(program);
                for (const script of scripts) {
                    const stack = [];
                    const ranges = [];
                    for (const marker of markers.get(script)) {
                        if (marker.isOpening) {
                            stack.push(marker);
                            continue;
                        }

                        const opening = stack.pop();
                        if (opening?.standalone && opening.banner && marker.standalone) {
                            ranges.push([opening.comment.range[1], marker.comment.range[0]]);
                        }
                    }

                    for (const statement of program.body) {
                        if (!inside(script, statement) || isExempt(statement, script, sourceCode)) continue;
                        if (ranges.some(([start, end]) => start <= statement.range[0] && statement.range[1] <= end)) continue;
                        context.report({ node: statement, messageId: 'region' });
                    }
                }
            },
        };
    },
};
