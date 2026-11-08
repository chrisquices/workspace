
// Set scheduling priority exclusively through the filename suffix.
// Remove named pass exports, including aliased exports and re-exports.
// Source inspection catches explicit exports. Resolved module metadata also
// exposes pass values forwarded through export-star declarations.

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Ban named pass exports so rule scheduling comes exclusively from filename priority suffixes.' },
        schema: [],
        messages: {
            pass: 'Remove the named pass export. Set this rule\'s scheduling priority through its -P<number>.js filename suffix.',
        },
    },

    create(context) {
        return {
            Program(node) {
                const sourceCode = context.sourceCode;
                const exportedPass = node.body.find(function (statement) {
                    if (statement.type === 'ExportAllDeclaration') {
                        return (statement.exported?.name ?? statement.exported?.value) === 'pass';
                    }

                    if (statement.type !== 'ExportNamedDeclaration') {
                        return false;
                    }

                    return statement.specifiers.some(function (specifier) {
                        return (specifier.exported.name ?? specifier.exported.value) === 'pass';
                    }) || (statement.declaration && sourceCode.getDeclaredVariables(statement.declaration).some(function (variable) {
                        return variable.name === 'pass';
                    }));
                });
                const metadata = context.settings.workspaceRuleMetadata?.[context.filename];

                if (exportedPass || metadata?.exports.includes('pass')) {
                    context.report({ node: exportedPass ?? node, messageId: 'pass' });
                }
            },
        };
    },
};
