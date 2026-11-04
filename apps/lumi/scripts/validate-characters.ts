import {readdir, readFile} from 'node:fs/promises';
import {parseLumiDefinition} from 'workspace-packages/ui-engines/lumi/character';

const directory = new URL('../characters/', import.meta.url);
const names = (await readdir(directory)).filter(function (name) {return name.endsWith('.json');}).sort();
const identifiers = new Set<string>();

for (const name of names) {
    try {
        const definition = await readFile(new URL(name, directory), 'utf8');
        const scene = parseLumiDefinition(definition);
        const character = scene.character;

        if (!character || identifiers.has(character.id)) {
            throw new Error(`Saved characters must use lumi-character/1 and have unique IDs.`);
        }

        identifiers.add(character.id);
        console.log(`${name}: ${scene.parts.length} parts, ${character.expressions.length} expressions`);
    } catch (error) {
        throw new Error(`${name}: ${error instanceof Error ? error.message : 'Invalid character asset.'}`, {cause: error});
    }
}

if (!identifiers.has('lumi')) {
    throw new Error(`The default lumi character is required.`);
}
