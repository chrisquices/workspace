import { ESLint } from 'eslint';

async function run() {
    process.env.ESLINT_CUSTOM_ONLY = '1';
    const targets = process.argv.length > 2 ? process.argv.slice(2) : ['.'];
    const { priorities } = await import('./eslint.config.js');
    let failed = false;

    for (const priority of priorities) {
        process.env.ESLINT_PASS = String(priority);
        const { default: overrideConfig } = await import(`./eslint.config.js?priority=${priority}`);
        const eslint = new ESLint({ overrideConfigFile: true, overrideConfig, fix: true });
        const results = await eslint.lintFiles(targets);

        await ESLint.outputFixes(results);

        const formatter = await eslint.loadFormatter('stylish');
        const output = formatter.format(results);

        if (output) {
            process.stdout.write(output);
        }

        if (results.some(function (result) {
            return result.errorCount > 0;
        })) {
            failed = true;
        }
    }

    process.exitCode = failed ? 1 : 0;
}

try {
    await run();
} catch (error) {
    console.error(error);
    process.exitCode = 2;
}
