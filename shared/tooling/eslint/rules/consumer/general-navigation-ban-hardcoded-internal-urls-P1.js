import { moduleScope, propertyName, resolveImport, templateVariable, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';
import { createInertiaBindings, inertiaPackages } from '#eslint/rules/consumer/shared/inertia-bindings.js';

const routerMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'visit', 'prefetch', 'push', 'replace']);
const formMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'submit']);
const unknownString = { prefix: '', complete: false };

function isInternal(value) {
    const text = value.trim();

    return Boolean(text) && !/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/iu.test(text);
}

function normalizeTag(name) {
    return name.replace(/-/gu, '').toLowerCase();
}

export default {
    meta: {
        type: 'problem',
        docs: {
            description: 'Require project routing helpers for internal Inertia router and form destinations and native or Inertia link hrefs. Follow statically known constants, composed strings, and route objects.',
        },
        schema: [],
        messages: {
            forbidden: 'Replace this hardcoded internal URL with an existing project routing helper for the same destination. Preserve route parameters, query data, HTTP method, and request or navigation options. Check the generated routes or controller actions to select the helper.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const bindings = createInertiaBindings(sourceCode);
        const calls = [];

        function joinStrings(left, right) {
            return left.flatMap(function (start) {
                return right.map(function (end) {
                    return {
                        prefix: start.complete ? start.prefix + end.prefix : start.prefix,
                        complete: start.complete && end.complete,
                    };
                });
            });
        }

        function strings(expression, seen = new Set()) {
            return bindings.resolve(expression, seen, function (node, visited) {
                if (!node) {
                    return [unknownString];
                }

                if (node.type === 'Literal' && typeof node.value === 'string') {
                    return [{ prefix: node.value, complete: true }];
                }

                if (node.type === 'ConditionalExpression') {
                    return [...strings(node.consequent, visited), ...strings(node.alternate, visited)];
                }

                if (node.type === 'LogicalExpression') {
                    return [...strings(node.left, visited), ...strings(node.right, visited)];
                }

                if (node.type === 'BinaryExpression' && node.operator === '+') {
                    return joinStrings(strings(node.left, visited), strings(node.right, visited));
                }

                if (node.type === 'TemplateLiteral') {
                    let values = [{ prefix: node.quasis[0].value.cooked ?? node.quasis[0].value.raw, complete: true }];

                    for (let index = 0; index < node.expressions.length; index++) {
                        values = joinStrings(values, strings(node.expressions[index], visited));
                        values = joinStrings(values, [{ prefix: node.quasis[index + 1].value.cooked ?? node.quasis[index + 1].value.raw, complete: true }]);
                    }

                    return values;
                }

                return [unknownString];
            });
        }

        function hasHardcodedUrl(expression, seen = new Set()) {
            return bindings.resolve(expression, seen, function (node, visited) {
                if (!node) {
                    return false;
                }

                if (node.type === 'ConditionalExpression') {
                    return hasHardcodedUrl(node.consequent, visited) || hasHardcodedUrl(node.alternate, visited);
                }

                if (node.type === 'LogicalExpression') {
                    return hasHardcodedUrl(node.left, visited) || hasHardcodedUrl(node.right, visited);
                }

                if (node.type === 'ObjectExpression') {
                    return bindings.objectProperty(node, 'url', visited).some(function (value) {
                        return value.expression && hasHardcodedUrl(value.expression, value.seen);
                    });
                }

                return strings(node, visited).some(function (value) {
                    return isInternal(value.prefix);
                });
            });
        }

        function checkCall(node) {
            const callee = unwrapExpression(node.callee);

            if (callee?.type !== 'MemberExpression') {
                return;
            }

            const method = propertyName(callee);

            if (!routerMethods.has(method) && !formMethods.has(method)) {
                return;
            }

            const kind = bindings.receiverKind(callee.object, method);

            if ((kind !== 'router' || !routerMethods.has(method)) && (kind !== 'form' || !formMethods.has(method))) {
                return;
            }

            let destinationIndex = 0;

            if (method === 'submit') {
                const first = node.arguments[0];
                const hasMethod = strings(first).some(function (value) {
                    return value.complete && /^(get|post|put|patch|delete|head|options)$/iu.test(value.prefix);
                });
                const isRouteObject = bindings.resolve(first, new Set(), function (value) {
                    return value?.type === 'ObjectExpression';
                });
                const hasUrlArgument = strings(node.arguments[1]).some(function (value) {
                    return Boolean(value.prefix);
                });

                if (!isRouteObject && (hasMethod || hasUrlArgument || node.arguments.length >= 3)) {
                    destinationIndex = 1;
                }
            }

            if (node.arguments.slice(0, destinationIndex + 1).some(function (argument) {
                return argument.type === 'SpreadElement';
            })) {
                return;
            }

            const destination = node.arguments[destinationIndex];

            if (hasHardcodedUrl(destination)) {
                context.report({ node: destination, messageId: 'forbidden' });
            }
        }

        function isVueLink(element) {
            if (element.rawName === 'a') {
                return true;
            }

            const [tag, member, ...rest] = element.rawName.split('.');

            if (rest.length || (member && member !== 'Link')) {
                return false;
            }

            for (const name of moduleScope(sourceCode).set.keys()) {
                if (name !== tag && !(tag.includes('-') && normalizeTag(name) === normalizeTag(tag))) {
                    continue;
                }

                const variable = templateVariable(name, element, sourceCode);
                const identifier = variable?.defs?.[0]?.name;
                const binding = identifier && resolveImport(identifier, sourceCode);

                if (inertiaPackages.has(binding?.source) && binding.name === (member ? '*' : 'Link')) {
                    return true;
                }
            }

            return false;
        }

        function checkVueAttribute(attribute) {
            if (!isVueLink(attribute.parent.parent)) {
                return;
            }

            if (!attribute.directive) {
                if (attribute.key.name === 'href' && isInternal(attribute.value?.value ?? '')) {
                    context.report({ node: attribute, messageId: 'forbidden' });
                }

                return;
            }

            if (attribute.key.name.name !== 'bind') {
                return;
            }

            const argument = attribute.key.argument;
            const isHref = argument?.type === 'VIdentifier' ? argument.name === 'href'
                : argument && strings(argument.expression).some(function (value) {
                    return value.complete && value.prefix === 'href';
                });
            const hardcoded = argument ? isHref && hasHardcodedUrl(attribute.value?.expression)
                : bindings.objectProperty(attribute.value?.expression, 'href').some(function (value) {
                    return value.expression && hasHardcodedUrl(value.expression, value.seen);
                });

            if (hardcoded) {
                context.report({ node: attribute, messageId: 'forbidden' });
            }
        }

        function checkJsxLink(element) {
            const binding = resolveImport(element.name, sourceCode);

            if (!(element.name.type === 'JSXIdentifier' && element.name.name === 'a')
                && !(inertiaPackages.has(binding?.source) && binding.name === 'Link')) {
                return;
            }

            let values = [];

            for (const attribute of element.attributes) {
                if (attribute.type === 'JSXSpreadAttribute') {
                    const spread = bindings.objectProperty(attribute.argument, 'href');
                    const previousValues = values.length ? values : [{ absent: true }];
                    values = previousValues.flatMap(function (previous) {
                        return spread.map(function (next) {
                            return next.absent ? previous : next;
                        });
                    });
                } else if (attribute.name.name === 'href') {
                    const value = attribute.value?.type === 'JSXExpressionContainer' ? attribute.value.expression : attribute.value;
                    values = [{ expression: value }];
                }
            }

            if (values.some(function (value) {
                return value.expression && hasHardcodedUrl(value.expression, value.seen);
            })) {
                context.report({ node: element, messageId: 'forbidden' });
            }
        }

        const scriptVisitor = {
            CallExpression(node) {
                calls.push(node);
            },
            JSXOpeningElement: checkJsxLink,
            'Program:exit'() {
                bindings.registerForms(calls);

                for (const call of calls) {
                    checkCall(call);
                }
            },
        };
        const templateVisitor = { CallExpression: checkCall, VAttribute: checkVueAttribute };

        return sourceCode.parserServices.defineTemplateBodyVisitor?.(templateVisitor, scriptVisitor) ?? scriptVisitor;
    },
};
