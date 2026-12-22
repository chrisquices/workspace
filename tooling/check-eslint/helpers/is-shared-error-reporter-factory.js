import { dirname, resolve } from "node:path";
import { resolveImportOrigin } from "#eslint/helpers/resolve-import-origin.js";

export function isSharedErrorReporterFactory(expression, context) {
    const origin = resolveImportOrigin(expression, context.sourceCode);

    if (origin?.name !== "createErrorReporter") {
        return false;
    }

    if (origin.source === "lib-strata/headless/core" || origin.source === "workspace-packages/ui-engines/shared/core") {
        return true;
    }

    const sharedCore = context.settings.workspace?.sharedCore;

    if (!sharedCore || !origin.source.startsWith(".")) {
        return false;
    }

    const target = resolve(dirname(context.filename), origin.source).replace(/\.[jt]s$/u, "");

    return [sharedCore, resolve(sharedCore, "index"), resolve(sharedCore, "core")].includes(target);
}
