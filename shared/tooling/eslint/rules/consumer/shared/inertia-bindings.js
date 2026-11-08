import { constantValue, propertyName, resolveImport, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

export const inertiaPackages = new Set(['@inertiajs/core', '@inertiajs/vue3', '@inertiajs/react', '@inertiajs/svelte']);

const unknownProperty = { unknown: true };
const absentProperty = { absent: true };

export function createInertiaBindings(sourceCode) {
    const helperDefinitions = new WeakSet();

    function resolve(expression, seen, inspect) {
        const node = unwrapExpression(expression);
        const constant = constantValue(node, sourceCode);

        if (constant) {
            if (seen.has(constant.variable)) {
                return inspect(undefined, seen);
            }

            return resolve(constant.expression, new Set([...seen, constant.variable]), inspect);
        }

        if (node?.type === 'ConditionalExpression') {
            return resolve(node.test, seen, function (test) {
                return test?.type === 'Literal'
                    ? resolve(test.value ? node.consequent : node.alternate, seen, inspect)
                    : inspect(node, seen);
            });
        }

        if (node?.type === 'LogicalExpression') {
            return resolve(node.left, seen, function (left) {
                if (left?.type !== 'Literal') {
                    return inspect(node, seen);
                }

                const useRight = node.operator === '&&' ? Boolean(left.value)
                    : node.operator === '||' ? !left.value
                    : left.value === null;

                return useRight ? resolve(node.right, seen, inspect) : inspect(left, seen);
            });
        }

        return inspect(node, seen);
    }

    function objectProperty(expression, name, seen = new Set()) {
        return resolve(expression, seen, function (node, visited) {
            if (node?.type === 'ConditionalExpression') {
                return [...objectProperty(node.consequent, name, visited), ...objectProperty(node.alternate, name, visited)];
            }

            if (node?.type === 'LogicalExpression') {
                return [...objectProperty(node.left, name, visited), ...objectProperty(node.right, name, visited)];
            }

            if (node?.type !== 'ObjectExpression') {
                return [unknownProperty];
            }

            let values = [absentProperty];

            for (const property of node.properties) {
                if (property.type === 'SpreadElement') {
                    const spread = objectProperty(property.argument, name, visited);
                    values = values.flatMap(function (previous) {
                        return spread.map(function (next) {
                            return next.absent ? previous : next;
                        });
                    });
                    continue;
                }

                const key = propertyName(property);

                if (key === name) {
                    values = property.kind === 'init' ? [{ expression: property.value, seen: visited }] : [unknownProperty];
                } else if (key === null) {
                    values = [unknownProperty];
                }
            }

            return values;
        });
    }

    function isHelperFactory(call) {
        const binding = resolveImport(call.callee, sourceCode);

        return binding?.source === 'workspace-packages/inertia-helper' && binding.name === 'useInertiaHelperForm';
    }

    function registerForms(calls) {
        for (const call of calls) {
            if (!isHelperFactory(call)) {
                continue;
            }

            for (const value of objectProperty(call.arguments[0], 'form')) {
                resolve(value.expression, value.seen ?? new Set(), function (node) {
                    if (node?.type === 'ObjectExpression') {
                        helperDefinitions.add(node);
                    }
                });
            }
        }
    }

    function hasInheritedMethod(definition, method, seen = new Set()) {
        return objectProperty(definition, method, seen).every(function (value) {
            return value.absent;
        });
    }

    function receiverKind(expression, method, seen = new Set()) {
        const imported = resolveImport(expression, sourceCode);

        if (inertiaPackages.has(imported?.source) && imported.name === 'router') {
            return 'router';
        }

        return resolve(expression, seen, function (node, visited) {
            if (node?.type === 'ConditionalExpression' || node?.type === 'LogicalExpression') {
                const first = node.consequent ?? node.left;
                const second = node.alternate ?? node.right;
                const kind = receiverKind(first, method, visited);

                return kind && kind === receiverKind(second, method, visited) ? kind : null;
            }

            if (node?.type === 'CallExpression') {
                const factory = resolveImport(node.callee, sourceCode);

                if (inertiaPackages.has(factory?.source) && factory.name === 'useForm') {
                    return 'form';
                }

                if (isHelperFactory(node) && objectProperty(node.arguments[0], 'form').every(function (value) {
                    return value.expression && hasInheritedMethod(value.expression, method, value.seen);
                })) {
                    return 'form';
                }
            }

            if (node?.type === 'ThisExpression') {
                let scope = sourceCode.getScope(node);

                while (scope && (scope.type !== 'function' || scope.block.type === 'ArrowFunctionExpression')) {
                    if (scope.type === 'class-field-initializer' || scope.type === 'class-static-block') {
                        return null;
                    }

                    scope = scope.upper;
                }

                let owner = scope?.block;

                while (owner?.parent && unwrapExpression(owner.parent) === scope.block) {
                    owner = owner.parent;
                }

                const definition = owner?.parent?.type === 'Property' ? owner.parent.parent : null;

                if (helperDefinitions.has(definition) && hasInheritedMethod(definition, method)) {
                    return 'form';
                }
            }

            return null;
        });
    }

    return { resolve: resolve, objectProperty: objectProperty, registerForms: registerForms, receiverKind: receiverKind };
}
