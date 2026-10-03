import {
    createInertiaReceiverResolver, createScopedBindingResolver, inertiaPackages,
    propertyName,
} from '../../helpers/inertia-request.js';
import { unwrapScriptExpression } from '../../helpers/script-props.js';

const routerMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'visit', 'prefetch', 'push', 'replace']);
const formMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'submit']);
const unknownString = {prefix: '', complete: false};
const unknownProperty = {unknown: true};
const absentProperty = {absent: true};
const isInternal = (value) => Boolean(value.trim()) && !/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value.trim());
const normalizeTag = (name) => name.replace(/-/g, '').toLowerCase();

export default {
    meta: {
        type: 'problem',
        docs: {description: 'Require routing helpers for internal Inertia destinations and native anchor hrefs.'},
        schema: [],
        messages: {
            forbidden: 'Replace this hardcoded URL with the project’s routing helper. Preserve the destination, HTTP method, and parameters.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const bindings = createScopedBindingResolver(sourceCode);
        const receiverKind = createInertiaReceiverResolver(sourceCode, bindings);

        function resolve(expression, seen, inspect) {
            const node = unwrapScriptExpression(expression);
            const value = bindings.constant(node);

            if (!value) return inspect(node, seen);
            if (seen.has(value.variable)) return inspect(undefined, seen);

            return resolve(value.expression, new Set([...seen, value.variable]), inspect);
        }

        function joinStrings(left, right) {
            return left.flatMap((start) => right.map((end) => ({
                prefix: start.complete ? start.prefix + end.prefix : start.prefix,
                complete: start.complete && end.complete,
            })));
        }

        // Classify the entire known prefix, never an internal-looking suffix of an external URL.
        function strings(expression, seen = new Set()) {
            return resolve(expression, seen, (node, visited) => {
                if (!node) return [unknownString];
                if (node.type === 'Literal' && typeof node.value === 'string') return [{prefix: node.value, complete: true}];
                if (node.type === 'ConditionalExpression') return [...strings(node.consequent, visited), ...strings(node.alternate, visited)];
                if (node.type === 'LogicalExpression') return [...strings(node.left, visited), ...strings(node.right, visited)];
                if (node.type === 'BinaryExpression' && node.operator === '+') {
                    return joinStrings(strings(node.left, visited), strings(node.right, visited));
                }
                if (node.type === 'TemplateLiteral') {
                    let values = [{prefix: node.quasis[0].value.cooked ?? node.quasis[0].value.raw, complete: true}];

                    for (let index = 0; index < node.expressions.length; index++) {
                        values = joinStrings(values, strings(node.expressions[index], visited));
                        values = joinStrings(values, [{prefix: node.quasis[index + 1].value.cooked ?? node.quasis[index + 1].value.raw, complete: true}]);
                    }

                    return values;
                }

                return [unknownString];
            });
        }

        // Later properties and spreads determine the effective URL. Other fields are not URLs.
        function objectProperty(expression, name, seen = new Set()) {
            return resolve(expression, seen, (node, visited) => {
                if (node?.type === 'ConditionalExpression') {
                    return [...objectProperty(node.consequent, name, visited), ...objectProperty(node.alternate, name, visited)];
                }
                if (node?.type === 'LogicalExpression') {
                    return [...objectProperty(node.left, name, visited), ...objectProperty(node.right, name, visited)];
                }
                if (node?.type !== 'ObjectExpression') return [unknownProperty];

                let values = [absentProperty];

                for (const property of node.properties) {
                    if (property.type === 'SpreadElement') {
                        const spread = objectProperty(property.argument, name, visited);
                        values = values.flatMap((previous) => spread.map((next) => next.absent ? previous : next));
                        continue;
                    }

                    const key = propertyName(property);

                    if (key === name) values = property.kind === 'init' ? [{expression: property.value, seen: visited}] : [unknownProperty];
                    else if (key === undefined) values = [unknownProperty];
                }

                return values;
            });
        }

        function hasHardcodedUrl(expression, seen = new Set()) {
            return resolve(expression, seen, (node, visited) => {
                if (!node) return false;
                if (node.type === 'ConditionalExpression') return hasHardcodedUrl(node.consequent, visited) || hasHardcodedUrl(node.alternate, visited);
                if (node.type === 'LogicalExpression') return hasHardcodedUrl(node.left, visited) || hasHardcodedUrl(node.right, visited);
                if (node.type === 'ObjectExpression') {
                    return objectProperty(node, 'url', visited).some((value) => value.expression && hasHardcodedUrl(value.expression, value.seen));
                }

                return strings(node, visited).some((value) => isInternal(value.prefix));
            });
        }

        function isLink(element) {
            if (element.rawName === 'a') return true;

            const [tag, member, ...rest] = element.rawName.split('.');

            if (rest.length || (member && member !== 'Link')) return false;

            for (const [name] of bindings.moduleScope.set) {
                if (name !== tag && !(tag.includes('-') && normalizeTag(name) === normalizeTag(tag))) continue;

                const variable = bindings.templateVariable(name, element);
                const definition = variable?.defs.find((entry) => entry.type === 'ImportBinding');

                if (!definition || definition.parent.importKind === 'type' || definition.node.importKind === 'type'
                    || !inertiaPackages.has(definition.parent.source.value)) continue;

                if (member) return definition.node.type === 'ImportNamespaceSpecifier';

                if (definition.node.type === 'ImportSpecifier'
                    && (definition.node.imported.name ?? definition.node.imported.value) === 'Link') return true;
            }

            return false;
        }

        function checkCall(node) {
            const callee = unwrapScriptExpression(node.callee);

            if (callee?.type !== 'MemberExpression') return;

            const method = propertyName(callee);
            const kind = receiverKind(callee.object, method);

            if (!(kind === 'router' ? routerMethods : kind === 'form' ? formMethods : new Set()).has(method)) return;

            let destination = node.arguments[0];

            if (method === 'submit') {
                const first = strings(destination);
                const hasMethod = first.some((value) => value.complete && /^(get|post|put|patch|delete|head|options)$/i.test(value.prefix));
                const isRouteObject = resolve(destination, new Set(), (value) => value?.type === 'ObjectExpression');
                const hasUrlArgument = strings(node.arguments[1]).some((value) => value.prefix);

                // A route object can be passed directly; method/url overloads use argument two.
                if (!isRouteObject && (hasMethod || hasUrlArgument || node.arguments.length >= 3)) destination = node.arguments[1];
            }

            if (node.arguments.slice(0, node.arguments.indexOf(destination) + 1).some((argument) => argument.type === 'SpreadElement')) return;
            if (hasHardcodedUrl(destination)) context.report({node: destination, messageId: 'forbidden'});
        }

        const scriptVisitor = {CallExpression: checkCall};
        const templateVisitor = {
            CallExpression: checkCall,
            VAttribute(attribute) {
                if (!isLink(attribute.parent.parent)) return;

                if (!attribute.directive) {
                    if (attribute.key.name === 'href' && isInternal(attribute.value?.value ?? '')) {
                        context.report({node: attribute, messageId: 'forbidden'});
                    }

                    return;
                }
                if (attribute.key.name.name !== 'bind') return;

                const argument = attribute.key.argument;
                const isHref = argument?.type === 'VIdentifier' ? argument.name === 'href'
                    : argument && strings(argument.expression).some((value) => value.complete && value.prefix === 'href');
                const hardcoded = argument ? isHref && hasHardcodedUrl(attribute.value?.expression)
                    : objectProperty(attribute.value?.expression, 'href').some((value) => value.expression && hasHardcodedUrl(value.expression, value.seen));

                if (hardcoded) context.report({node: attribute, messageId: 'forbidden'});
            },
        };

        return sourceCode.parserServices.defineTemplateBodyVisitor
            ? sourceCode.parserServices.defineTemplateBodyVisitor(templateVisitor, scriptVisitor)
            : scriptVisitor;
    },
};
