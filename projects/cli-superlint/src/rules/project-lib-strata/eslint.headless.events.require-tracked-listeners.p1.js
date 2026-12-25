// @description Register event listeners through a factory tracking helper or a coordinator with a signal aborted on destroy.
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";

function unwrap(node) {
    while (node && ["TSAsExpression", "TSTypeAssertion", "TSNonNullExpression", "TSSatisfiesExpression", "ChainExpression"].includes(node.type)) node = node.expression;
    return node;
}

// A shared coordinator owns its listeners until the last subscriber releases it.
function isCoordinatorRegistration(call, factory) {
    if (factory?.type !== "FunctionDeclaration" || !/^create[A-Z]/.test(factory.id?.name ?? "")) {
        return false;
    }

    const signal = call.arguments[2]?.properties?.find(function (property) {
        return property.type === "Property" && !property.computed && property.key.name === "signal";
    })?.value;

    if (signal?.type !== "MemberExpression" || signal.property.name !== "signal") {
        return false;
    }

    const controller = signal.object.name;
    const statements = factory.body.body;
    const owned = statements.some(function (statement) {
        return statement.kind === "const" && statement.declarations.some(function (declaration) {
            return declaration.id.name === controller && declaration.init?.type === "NewExpression"
                && declaration.init.callee.name === "AbortController";
        });
    });
    const destroy = statements.find(function (statement) {
        return statement.type === "FunctionDeclaration" && statement.id.name === "destroy";
    });
    const abort = destroy?.body.body[0]?.expression?.callee;

    if (!owned || abort?.object?.name !== controller || abort.property.name !== "abort") {
        return false;
    }

    const result = statements.at(-1)?.argument;
    const object = result?.type === "Identifier"
        ? statements
            .flatMap(function (statement) {
                return statement.declarations ?? [];
            })
            .find(function (declaration) { return declaration.id.name === result.name; })?.init
        : result;

    return object?.properties?.some(function (property) {
        return property.key?.name === "destroy" && property.value?.name === "destroy";
    });
}

export default {
    meta: {
        type: "suggestion",
        description: "Register event listeners through a factory tracking helper or a coordinator with a signal aborted on destroy.",
        schema: [],
        messages: {
            tracked: "Register this listener through registerEventListener(). Shared coordinators must abort the listener signal on destroy().",
        },
    },

    create(context) {
        function isRegistration(callee) {
            callee = unwrap(callee);

            if (callee.type === "MemberExpression") {
                return callee.computed
                    ? callee.property.type === "Literal" && callee.property.value === "addEventListener"
                    : callee.property.name === "addEventListener";
            }

            if (callee.type !== "Identifier" || callee.name !== "addEventListener") {
                return false;
            }

            let scope = context.sourceCode.getScope(callee);

            while (scope) {
                const binding = scope.set.get("addEventListener");

                if (binding) {
                    return binding.defs.length === 0;
                }

                scope = scope.upper;
            }
            return true;
        }

        return {
            CallExpression(node) {
                if (!isRegistration(node.callee)) return;

                let enclosing = node.parent;

                while (enclosing && !["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"].includes(enclosing.type)) {
                    enclosing = enclosing.parent;
                }
                const factory = enclosing?.parent?.parent;
                const allowed = enclosing?.type === "FunctionDeclaration" && enclosing.id?.name === "registerEventListener"
                    && factory && enclosing.parent === factory.body
                    && (isHeadlessFactory(factory, context) || isCoordinatorRegistration(node, factory));

                if (!allowed) {
                    context.report({
                        node: node,
                        messageId: "tracked",
                    });
                }
            },
        };
    },
};
