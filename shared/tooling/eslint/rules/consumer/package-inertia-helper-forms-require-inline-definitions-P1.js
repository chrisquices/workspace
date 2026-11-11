// Keep form fields and methods explicitly visible; unknown members are manual.
import { createInertiaBindings } from '#eslint/rules/consumer/shared/inertia-bindings.js';
import { propertyName, resolveImport, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

export default {
    meta: {
        type: 'problem',
        docs: { description: 'Require inline Inertia Helper form definitions with explicit fields and methods instead of spreads or unknown computed member names.' },
        schema: [],
        messages: {
            definition: 'Define useInertiaHelperForm fields and methods inside an explicit inline form object. Preserve values, initialization order, method behavior, and references when moving the definition.',
            unknown: 'Declare this form member explicitly instead of using a spread or unknown computed name. Preserve its data and behavior; keep the form methods handleSubmit() and submit() visible. Choosing members requires manual correction.',
        },
    },
    create(context) {
        const sourceCode = context.sourceCode;
        const bindings = createInertiaBindings(sourceCode);
        const reported = new WeakSet();

        return {
            CallExpression(node) {
                const factory = resolveImport(node.callee, sourceCode);
                if (factory?.source !== 'workspace-packages/inertia-helper' || factory.name !== 'useInertiaHelperForm') return;

                const argument = unwrapExpression(node.arguments[0]);
                const definitions = node.arguments.length === 1 && argument?.type === 'ObjectExpression'
                    ? bindings.objectProperty(argument, 'form') : [];
                if (definitions.length !== 1 || unwrapExpression(definitions[0].expression)?.type !== 'ObjectExpression') {
                    context.report({ node: node, messageId: 'definition' });
                    return;
                }

                const definition = unwrapExpression(definitions[0].expression);
                if (reported.has(definition)) return;
                reported.add(definition);

                for (const property of definition.properties) {
                    if (property.type === 'SpreadElement' || propertyName(property) === null) {
                        context.report({ node: property, messageId: 'unknown' });
                    }
                }
            },
        };
    },
};
