#!/usr/bin/env node

import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ESLint } from 'eslint';

async function run() {
    const workspaceDirectory = fileURLToPath(new URL('../../../', import.meta.url));
    const { values } = parseArgs({
        options: {
            file: { type: 'string' },
            folder: { type: 'string' },
        },
    });

    if (values.file !== undefined && values.folder !== undefined) {
        throw new TypeError('Use either --file or --folder in one run.');
    }

    const selectedPath = values.file ?? values.folder;
    let target = workspaceDirectory;

    if (selectedPath !== undefined) {
        if (selectedPath === '') {
            throw new TypeError('Provide a nonempty path for --file or --folder.');
        }

        target = resolve(selectedPath);
        const entry = statSync(target);

        if (values.file !== undefined && !entry.isFile()) {
            throw new TypeError(`The --file target must be a file. Received ${target}`);
        }

        if (values.folder !== undefined && !entry.isDirectory()) {
            throw new TypeError(`The --folder target must be a folder. Received ${target}`);
        }
    }

    process.env.ESLINT_CUSTOM_ONLY = '1';
    const targets = [target];
    const configUrl = import.meta.resolve('#eslint/eslint.config.js');
    const { priorities } = await import(configUrl);
    const pendingChecks = new Map();

    // Run lower priorities first, with one ESLint fix pass per discovered value.
    // Rules sharing a priority run together. Later priorities can refine earlier
    // cleanup. Avoid contradictory fixers within the same priority.
    for (const priority of priorities) {
        process.env.ESLINT_PASS = String(priority);
        const { default: overrideConfig } = await import(`${configUrl}?priority=${priority}`);
        const eslint = new ESLint({ cwd: workspaceDirectory, overrideConfigFile: true, overrideConfig: overrideConfig, fix: true });
        const results = await eslint.lintFiles(targets);

        await ESLint.outputFixes(results);

        for (const result of results) {
            if (result.messages.length === 0) {
                continue;
            }

            const ruleIds = pendingChecks.get(result.filePath) ?? new Set();

            for (const message of result.messages) {
                ruleIds.add(message.ruleId);
            }

            pendingChecks.set(result.filePath, ruleIds);
        }
    }

    if (pendingChecks.size === 0) {
        process.exitCode = 0;
        return;
    }

    // Recheck unresolved rule/file pairs against the final saved source, without
    // applying fixes. Later priorities intentionally override earlier cleanup,
    // so a full final lint would reintroduce expected baseline violations.
    // Fresh diagnostics also discard issues resolved by subsequent priorities.
    delete process.env.ESLINT_PASS;
    const { default: overrideConfig } = await import(`${configUrl}?report=final`);
    const finalResults = [];
    let formatter;

    for (const [filePath, ruleIds] of pendingChecks) {
        const eslint = new ESLint({
            cwd: workspaceDirectory,
            overrideConfigFile: true,
            overrideConfig: overrideConfig,
            fix: false,
            ruleFilter({ ruleId }) {
                return ruleIds.has(ruleId);
            },
        });
        finalResults.push(...await eslint.lintFiles([filePath]));
        formatter ??= await eslint.loadFormatter('stylish');
    }

    const output = formatter.format(finalResults);

    if (output) {
        process.stdout.write(output);
    }

    process.exitCode = finalResults.some(function (result) {
        return result.errorCount > 0;
    }) ? 1 : 0;
}

try {
    await run();
} catch (error) {
    console.error(error);
    process.exitCode = 2;
}
