import { unwrapScriptExpression } from './script-props.js';
import { formDefinition } from '../../../packages-js/inertia-helper/rules/shared/inertia-helper.js';

export const inertiaPackages = new Set(['@inertiajs/vue3', '@inertiajs/core', '@inertiajs/react', '@inertiajs/svelte']);

export function propertyName(node) {
    const key = unwrapScriptExpression(node.property ?? node.key);

    if (!node.computed && key?.type === 'Identifier') return key.name;
    if (key?.type === 'Literal') return typeof key.value === 'string' ? key.value : undefined;
    if (key?.type === 'TemplateLiteral' && !key.expressions.length) return key.quasis[0].value.cooked;

    return undefined;
}

// Vue template references belong to a separate AST and must not inherit script locals.
export function createScopedBindingResolver(sourceCode) {
    const moduleScope = sourceCode.scopeManager.scopes.find((scope) => scope.type === 'module')
        ?? sourceCode.scopeManager.globalScope;
    const templateLocal = {defs: [{type: 'TemplateVariable'}]};

    function findVariable(node) {
        for (let parent = node.parent; parent; parent = parent.parent) {
            if (parent.type !== 'VExpressionContainer') continue;

            const reference = parent.references?.find((entry) => entry.id === node);

            if (!reference || reference.variable) return templateLocal;

            return moduleScope.set.get(node.name);
        }

        let scope = sourceCode.getScope(node);

        while (scope) {
            const variable = scope.set.get(node.name);

            if (variable) return variable;

            scope = scope.upper;
        }

        return undefined;
    }

    function constant(expression) {
        const node = unwrapScriptExpression(expression);

        if (node?.type !== 'Identifier') return undefined;

        const variable = findVariable(node);
        const definition = variable?.defs.find((entry) => entry.type === 'Variable'
            && entry.parent.kind === 'const' && entry.node.id.type === 'Identifier');

        return definition?.node.init ? {variable, expression: definition.node.init} : undefined;
    }

    function imported(expression) {
        const node = unwrapScriptExpression(expression);

        if (node?.type === 'Identifier') {
            const definition = findVariable(node)?.defs.find((entry) => entry.type === 'ImportBinding');

            if (definition && definition.parent.importKind !== 'type' && definition.node.importKind !== 'type') {
                return {
                    source: definition.parent.source.value,
                    name: definition.node.type === 'ImportNamespaceSpecifier'
                        ? '*'
                        : definition.node.imported?.name ?? definition.node.imported?.value ?? 'default',
                };
            }
        }

        if (node?.type === 'MemberExpression') {
            const namespace = imported(node.object);

            if (namespace?.name === '*') return {source: namespace.source, name: propertyName(node)};
        }

        return undefined;
    }

    function templateVariable(name, element) {
        for (let parent = element; parent; parent = parent.parent) {
            if (parent.type === 'VElement' && parent.variables?.some((variable) => variable.id.name === name)) {
                return templateLocal;
            }
        }

        return moduleScope.set.get(name);
    }

    return {findVariable, constant, imported, templateVariable, moduleScope};
}

// Resolve actual imports and form instances, including aliases and lexical this.
export function createInertiaReceiverResolver(sourceCode, bindings = createScopedBindingResolver(sourceCode)) {
    const {findVariable, constant, imported} = bindings;

    function isFormFactory(expression) {
        const binding = imported(expression);

        return binding && ((binding.name === 'useForm' && inertiaPackages.has(binding.source))
            || (binding.name === 'useInertiaHelperForm' && binding.source === 'workspace-packages/inertia-helper'));
    }

    function hasNativeFormMethod(call, method) {
        if (!isFormFactory(call.callee)) return false;
        if (method !== 'submit' || imported(call.callee).name === 'useForm') return true;

        const definition = formDefinition(sourceCode, call);

        // Custom Inertia Helper submit arguments are application data, not destinations.
        return definition?.type === 'ObjectExpression' && definition.properties.every((property) => {
            if (property.type !== 'Property') return false;

            const name = propertyName(property);

            return name !== undefined && name !== 'submit';
        });
    }

    function isFormMethodThis(node, method) {
        let parent = node.parent;

        while (parent) {
            // Arrow callbacks retain the surrounding method's this; ordinary functions do not.
            if (['FunctionExpression', 'FunctionDeclaration'].includes(parent.type)) {
                const property = parent.parent;
                const definition = property?.type === 'Property' ? property.parent : undefined;
                if (definition?.type !== 'ObjectExpression') return false;
                let container = definition;
                while (container.parent && unwrapScriptExpression(container.parent) === definition) container = container.parent;
                const directCall = container.parent;
                if (directCall?.type === 'CallExpression' && directCall.arguments.includes(container)) {
                    return hasNativeFormMethod(directCall, method);
                }
                const formProperty = container.parent;
                const options = formProperty?.type === 'Property' ? formProperty.parent : undefined;
                let argument = options;
                while (argument?.parent && unwrapScriptExpression(argument.parent) === options) argument = argument.parent;
                const call = argument?.parent;

                return call?.type === 'CallExpression' && call.arguments.includes(argument)
                    && formDefinition(sourceCode, call) === definition && hasNativeFormMethod(call, method);
            }

            parent = parent.parent;
        }

        return false;
    }

    function isInertiaReceiver(expression, method, seen = new Set()) {
        const node = unwrapScriptExpression(expression);

        if (!node) return false;

        const binding = imported(node);

        if (binding?.name === 'router' && inertiaPackages.has(binding.source)) return 'router';
        if (node.type === 'ThisExpression') return isFormMethodThis(node, method) ? 'form' : false;
        if (node.type === 'MemberExpression' && unwrapScriptExpression(node.object)?.type === 'ThisExpression'
            && propertyName(node) === '$inertia') return 'router';

        if (node.type === 'CallExpression') {
            if (hasNativeFormMethod(node, method)) return 'form';

            const callee = unwrapScriptExpression(node.callee);

            return callee?.type === 'MemberExpression' && propertyName(callee) === 'transform'
                && isInertiaReceiver(callee.object, method, seen) === 'form' ? 'form' : false;
        }

        if (node.type === 'Identifier') {
            const variable = findVariable(node);

            if (node.name === '$inertia' && !variable?.defs.length) return 'router';

            const value = constant(node);

            if (value && !seen.has(value.variable)) {
                seen.add(value.variable);

                return isInertiaReceiver(value.expression, method, seen);
            }
        }

        return false;
    }

    return isInertiaReceiver;
}

const routerOptions = new Map([
  ['get', 2], ['post', 2], ['put', 2], ['patch', 2],
  ['delete', 1], ['visit', 1], ['prefetch', 1],
  ['reload', 0], ['push', 0], ['replace', 0],
]);
const formMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'submit']);

// The formatting rules apply only to calls inside Vue script sections.
export default (sourceCode) => {
  const scripts = sourceCode.parserServices.getDocumentFragment?.()?.children.filter(
    (node) => node.type === 'VElement' && node.rawName === 'script',
  ) ?? [];
  const receiverKind = createInertiaReceiverResolver(sourceCode);

  return (call) => {
    const script = scripts.find((node) => call.range[0] >= node.startTag.range[1]
      && call.range[1] <= (node.endTag?.range[0] ?? node.range[1]));
    const callee = unwrapScriptExpression(call.callee);
    if (!script || callee?.type !== 'MemberExpression') return undefined;
    const method = !callee.computed && callee.property.type === 'Identifier'
      ? callee.property.name
      : callee.property.type === 'Literal' ? callee.property.value : undefined;
    const kind = receiverKind(callee.object, method);
    let optionsIndex;

    if (kind === 'router' && routerOptions.has(method)) {
      optionsIndex = routerOptions.get(method);
    } else if (kind === 'form' && formMethods.has(method)) {
      optionsIndex = 1;
      if (method === 'submit') {
        const first = unwrapScriptExpression(call.arguments[0]);
        if (call.arguments.length >= 3 || (first?.type === 'Literal' && typeof first.value === 'string')) {
          optionsIndex = 2; // submit(method, url, options)
        } else if (call.arguments.length === 1 && first?.type === 'ObjectExpression') {
          const hasRouteKey = first.properties.some((property) => property.type === 'Property'
            && ['url', 'method'].includes(property.key.name ?? property.key.value));
          optionsIndex = hasRouteKey ? 1 : 0; // submit(route, options) or submit(options)
        }
      }
    } else {
      return undefined;
    }

    // A spread before the expected argument makes its position unknown.
    const options = call.arguments.slice(0, optionsIndex + 1).some((argument) => argument.type === 'SpreadElement')
      ? undefined : unwrapScriptExpression(call.arguments[optionsIndex]);
    return { method, kind, options, script };
  };
};
