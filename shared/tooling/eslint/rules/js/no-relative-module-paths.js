function getPath(node) {
    if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
    if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
    return null;
}

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow relative module paths in imports, re-exports, and require calls.'},
        schema: [],
        messages: {
            relative: 'Replace relative module path "{{path}}" with a configured alias or package import that resolves to the same module.',
        },
    },

    create(context) {
        function check(node) {
            const path = getPath(node);
            if (path !== null && /^\.{1,2}(?:\/|$)/.test(path)) {
                context.report({node, messageId: 'relative', data: {path}});
            }
        }

        return {
            ImportDeclaration(node) { check(node.source); },
            ExportNamedDeclaration(node) { check(node.source); },
            ExportAllDeclaration(node) { check(node.source); },
            ImportExpression(node) { check(node.source); },
            TSImportType(node) { check(node.source); },
            TSImportEqualsDeclaration(node) {
                if (node.moduleReference.type === 'TSExternalModuleReference') check(node.moduleReference.expression);
            },
            CallExpression(node) {
                if (node.callee.type !== 'Identifier' || node.callee.name !== 'require') return;
                // A locally defined function named require is not necessarily a module loader.
                let scope = context.sourceCode.getScope(node.callee);
                while (scope) {
                    const variable = scope.set.get('require');
                    if (variable) {
                        if (variable.defs.length > 0) return;
                        break;
                    }
                    scope = scope.upper;
                }
                check(node.arguments[0]);
            },
        };
    },
};
