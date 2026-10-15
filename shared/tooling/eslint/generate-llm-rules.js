import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {join, relative} from 'node:path';
import {pathToFileURL} from 'node:url';

async function readManifest(directory) {
    for (const filename of ['package.json', 'composer.json']) {
        try {
            return JSON.parse(await readFile(join(directory, filename), 'utf8'));
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }
    }
    throw new Error(`No package manifest found in ${directory}.`);
}

async function collectRules(directory) {
    let entries;
    try {
        entries = await readdir(directory, {withFileTypes: true});
    } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
    }

    const files = [];
    for (const entry of entries) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) files.push(...await collectRules(path));
        else if (entry.isFile() && entry.name.startsWith('llm-') && entry.name.endsWith('.js')) files.push(path);
    }
    return files.sort();
}

const directory = process.cwd();
const manifest = await readManifest(directory);
const documents = [];

for (const scope of ['consumer', 'provider']) {
    const rulesDirectory = join(directory, 'rules', scope);
    const fragments = [];
    for (const file of await collectRules(rulesDirectory)) {
        const {default: markdown} = await import(pathToFileURL(file).href);
        if (typeof markdown !== 'string' || !markdown.trim()) {
            throw new TypeError(`${file} must default-export a nonempty Markdown string.`);
        }
        fragments.push(`<!-- Source: ${relative(rulesDirectory, file)} -->\n${markdown.trim()}`);
    }
    const header = `# ${manifest.name} — ${scope} LLM rules\n\nGenerated file. For editing, edit the source \`llm-*.js\` files, not this MORE_RULES.md. Afterwards run quality:fix to regenerate the MORE_RULES.md.`;
    const body = fragments.length ? fragments.join('\n\n') : 'No LLM rules defined.';
    documents.push({rulesDirectory, markdown: `${header}\n\n${body}\n`});
}

for (const {rulesDirectory, markdown} of documents) {
    await mkdir(rulesDirectory, {recursive: true});
    const output = join(rulesDirectory, 'MORE_RULES.md');
    await writeFile(output, markdown, 'utf8');
    console.log(`Generated ${relative(directory, output)}`);
}
