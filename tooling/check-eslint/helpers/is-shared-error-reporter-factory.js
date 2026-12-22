import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveImportOrigin } from '#eslint/helpers/resolve-import-origin.js';

const sharedCore = fileURLToPath(new URL('../../../../projects/lib-strata/headless/core', import.meta.url));

export function isSharedErrorReporterFactory(expression, context) {
    const origin = resolveImportOrigin(expression, context.sourceCode);
    if (origin?.name !== 'createErrorReporter') return false;
    if (origin.source === 'lib-strata/headless/core' || origin.source === 'workspace-packages/ui-engines/shared/core') return true;
    if (!origin.source.startsWith('.')) return false;

    const target = resolve(dirname(context.filename), origin.source).replace(/\.[jt]s$/u, '');
    return [sharedCore, resolve(sharedCore, 'index'), resolve(sharedCore, 'core')].includes(target);
}
