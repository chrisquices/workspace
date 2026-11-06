import {readdir, readFile} from 'node:fs/promises';
import {parsePartigenDefinition} from 'workspace-packages/ui-engines/partigen/character';
import {parsePaintPlan} from 'workspace-packages/ui-engines/partigen/paint-plan';

const directory = new URL('../characters/', import.meta.url);
const names = (await readdir(directory)).filter(function (name) {return name.endsWith('.json');}).sort();
const identifiers = new Set<string>();

for (const name of names) {
    try {
        const definition = await readFile(new URL(name, directory), 'utf8');
        const scene = parsePartigenDefinition(definition);
        const character = scene.character;

        if (!character || identifiers.has(character.id)) {
            throw new Error(`Saved characters must use partigen-character/1 and have unique IDs.`);
        }

        identifiers.add(character.id);
        console.log(`${name}: ${scene.parts.length} parts, ${character.expressions.length} expressions`);
    } catch (error) {
        throw new Error(`${name}: ${error instanceof Error ? error.message : 'Invalid character asset.'}`, {cause: error});
    }
}

if (!identifiers.has('dango')) {
    throw new Error(`The default dango character is required.`);
}

const paintings = new URL('../paintings/', import.meta.url);

for (const name of (await readdir(paintings)).filter(function (file) {return file.endsWith('.json');})) {
    const plan = parsePaintPlan(await readFile(new URL(name, paintings), 'utf8'));
    console.log(`${name}: ${plan.passes.length} painting passes`);
}
