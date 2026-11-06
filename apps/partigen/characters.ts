import {parsePartigenDefinition} from 'workspace-packages/ui-engines/partigen/character';

const files = import.meta.glob('./characters/*.json', {eager: true, import: 'default'});
const identifiers = new Set<string>();

export const characters = Object.entries(files).map(function ([path, instruction]) {
    const character = parsePartigenDefinition(instruction).character;

    if (!character || identifiers.has(character.id)) {
        throw new Error(`${path}: saved characters must use partigen-character/1 and have unique IDs.`);
    }

    identifiers.add(character.id);
    return {id: character.id, label: character.label, instruction: instruction};
}).sort(function (a, b) {return a.label.localeCompare(b.label);});
