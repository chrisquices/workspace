import {onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {parsePaintPlan} from 'workspace-packages/ui-engines/partigen/paint-plan';
import type {PaintPlan, PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import {maxStoryShots, parseStory, type PaintStory, type StoryShot} from 'workspace-packages/ui-engines/partigen/story';
import {getStoryFile, readLocalStory, readStoryFile, saveLocalStory} from '#partigen/story-file';

export function useStory() {
    const story = shallowRef<PaintStory>({schema: 'partigen-story/1', title: 'Untitled story', shots: []});
    const references = shallowRef(new Map<string, PartigenRaster>());
    const selected = ref('');
    const ready = ref(false);
    const saving = ref(false);
    const error = ref('');
    type Version = {story: PaintStory; assets: Map<string, PartigenRaster>; selected: string};
    const past: Version[] = [], future: Version[] = [];
    const canUndo = ref(false), canRedo = ref(false);
    let revision = 0;
    let writes = Promise.resolve();
    let edit = 0;
    let local = true;
    let alive = true;

    function update(next: PaintStory, assets = references.value, remember = true): void {
        const validated = parseStory(next);
        const used = new Map<string, PartigenRaster>();
        for (const shot of validated.shots) {
            if (!shot.referenceId) continue;
            const reference = assets.get(shot.referenceId);

            if (!reference) {
                throw new Error('The shot is missing its reference.');
            }

            used.set(shot.referenceId, reference);
        }

        if (remember) {
            past.push({story: story.value, assets: references.value, selected: selected.value});
            future.length = 0;
            const retained = new Set(used.values());
            let extraBytes = 0;
            for (let i = past.length - 1; i >= 0; i--) {
                for (const raster of past[i].assets.values()) {
                    if (retained.has(raster)) continue;
                    retained.add(raster);
                    extraBytes += raster.pixels.byteLength;
                }

                if (extraBytes > 96 * 1024 * 1024 || past.length - i > 16) {
                    past.splice(0, i + 1);
                    break;
                }
            }
        }

        canUndo.value = past.length > 0;
        canRedo.value = future.length > 0;
        story.value = validated;
        references.value = used;
        const version = ++edit;
        if (!local) return;
        saving.value = true;
        writes = writes.then(async function () {
            if (version !== edit) return;

            if (!local) {
                saving.value = false;
                return;
            }

            try {
                const file = await getStoryFile(validated, used);

                if (version === edit) {
                    revision = await saveLocalStory(file, revision);
                }
            } catch (cause) {
                local = false;
                error.value = cause instanceof Error ? cause.message : 'Local save failed. Download your story to keep it.';
            } finally {
                if (version === edit) saving.value = false;
            }
        });
    }

    function restore(undo: boolean): void {
        const source = undo ? past : future, destination = undo ? future : past;
        const entry = source.pop();
        if (!entry) return;
        destination.push({story: story.value, assets: references.value, selected: selected.value});
        update(entry.story, entry.assets, false);
        selected.value = entry.selected;
    }

    function addShot(plan: PaintPlan, reference?: PartigenRaster, stillMs?: number, replace = false): void {
        if (!ready.value) return;

        if (!replace && story.value.shots.length >= maxStoryShots) {
            throw new RangeError('A story holds up to 24 shots.');
        }

        const old = replace && story.value.shots.find(function (item) {return item.id === selected.value;});
        const id = old ? old.id : crypto.randomUUID();
        const assets = new Map(references.value);
        let referenceId: string | undefined;

        if (reference) {
            for (const [key, raster] of assets) {
                if (raster === reference) referenceId = key;
            }
            if (!referenceId) referenceId = crypto.randomUUID();
            assets.set(referenceId, reference);
        }

        const snapshot = parsePaintPlan(plan);
        const duration = snapshot.passes.reduce(function (sum, pass) {return sum + pass.durationMs;}, 0);
        const start = Math.min(stillMs ?? (old ? old.startMs : 0), duration);
        const end = Math.max(start, Math.min(stillMs ?? (old ? old.endMs : duration), duration));
        const shot: StoryShot = {id: id, label: old ? old.label : undefined, referenceId: referenceId, plan: snapshot, startMs: start, endMs: end,
            holdMs: old ? old.holdMs : stillMs !== undefined ? 2400 : 800, liftMs: old ? old.liftMs : 0, transition: old ? old.transition : undefined, camera: old ? old.camera : undefined};
        const shots = old ? story.value.shots.map(function (item) {return item.id === old.id ? shot : item;}) : [...story.value.shots, shot];
        update({...story.value, shots: shots}, assets);
        selected.value = id;
    }

    function setShot(next: StoryShot): void {
        update({...story.value, shots: story.value.shots.map(function (shot) {return shot.id === next.id ? next : shot;})});
    }

    function moveShot(delta: number): void {
        const shots = story.value.shots.slice();
        const index = shots.findIndex(function (shot) {return shot.id === selected.value;});
        const dest = index + delta;
        if (index < 0 || dest < 0 || dest >= shots.length) return;
        [shots[index], shots[dest]] = [shots[dest], shots[index]];
        update({...story.value, shots: shots});
    }

    function removeShot(): void {
        const shots = story.value.shots;
        const index = shots.findIndex(function (shot) {return shot.id === selected.value;});
        if (index < 0) return;
        const next = shots.filter(function (shot) {return shot.id !== selected.value;});
        update({...story.value, shots: next});
        selected.value = next[Math.min(next.length - 1, index)]?.id ?? '';
    }

    async function openFile(file: Blob): Promise<void> {
        const result = await readStoryFile(file);
        if (!alive) return;
        update(result.story, result.references);
        selected.value = result.story.shots[0]?.id ?? '';
    }

    onMounted(async function () {
        try {
            const saved = await readLocalStory();
            const result = saved.file && await readStoryFile(saved.file);
            if (!alive) return;
            revision = saved.revision;

            if (result) {
                story.value = result.story;
                references.value = result.references;
                selected.value = result.story.shots[0]?.id ?? '';
            }
        } catch {
            local = false;
            error.value = 'Local story storage is unavailable. Use the story file to save your work.';
        } finally {
            if (alive) ready.value = true;
        }
    });
    onBeforeUnmount(function () {alive = false;});

    return {story: story, references: references, selected: selected, ready: ready, saving: saving, error: error,
        canUndo: canUndo, canRedo: canRedo, restore: restore, addShot: addShot, setShot: setShot, moveShot: moveShot, removeShot: removeShot, openFile: openFile, update: update};
}
