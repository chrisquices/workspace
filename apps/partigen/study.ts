import type {PaintPlan} from 'workspace-packages/ui-engines/partigen';
import type {PaintStory} from 'workspace-packages/ui-engines/partigen/story';

/** Three editable shots of the supplied portrait. All art direction lives in this demo, outside the engine. */
export function getPortraitStudy(plan: PaintPlan): PaintStory {
    const duration = plan.passes.reduce(function (sum, pass) {return sum + pass.durationMs;}, 0);
    const wide = {x: 50, y: 50, zoom: 1};
    const close = {x: 58, y: 37, zoom: 2.1};
    const shot = {plan: plan, endMs: duration, liftMs: 0};
    const opening = plan.passes.slice(0, 2);
    return {schema: 'partigen-story/1', title: '2B · Sand study', shots: [
        {...shot, id: 'arrival', label: 'Block in the silhouette', plan: {...plan, passes: opening}, startMs: 0,
            endMs: opening.reduce(function (sum, pass) {return sum + pass.durationMs;}, 0), holdMs: 450, liftMs: 2200, transition: 'morph'},
        {...shot, id: 'detail', label: 'Move into the detail', startMs: duration, holdMs: 2200, camera: {from: wide, to: close}},
        {...shot, id: 'departure', label: 'Return to paper', startMs: duration, holdMs: 1900, liftMs: 1900, camera: {from: close, to: wide}},
    ]};
}
