import { matchesVueComponentName } from "#eslint/matches-vue-component-name.js";
import { getImportedVueComponentRoots } from "#eslint/get-imported-vue-component-roots.js";

export function matchesVueComponentOrRoot(node, name, sourceCode) {
    return matchesVueComponentName(node, name) || (sourceCode && getImportedVueComponentRoots(sourceCode, node)
        .some(function (rawName) {
            return (matchesVueComponentName({
                type: "VElement",
                rawName: rawName,
            }, name));
        }));
}
