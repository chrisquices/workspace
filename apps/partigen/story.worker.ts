import type {PaintingClip, PaintResolution, PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import {getStoryClip, type PaintStory} from 'workspace-packages/ui-engines/partigen/story';

let clip: PaintingClip | null = null;
self.onmessage = function (event: MessageEvent<{story?: PaintStory; references?: Map<string, PartigenRaster>; resolution: PaintResolution; time?: number; id: number}>) {
    const data = event.data;
    try {
        if (data.story && data.references) {
            const story = getStoryClip(data.story, data.references, data.resolution);
            story.warm();
            clip = story;
            self.postMessage({id: data.id, width: clip.width, height: clip.height, title: clip.title, durationMs: clip.durationMs});
        } else if (clip && data.time !== undefined) {
            const pixels = clip.read(data.time).pixels.slice();
            self.postMessage({id: data.id, pixels: pixels}, {transfer: [pixels.buffer]});
        }
    } catch (cause) {
        self.postMessage({id: data.id, error: cause instanceof Error ? cause.message : 'The story frame could not be rendered.'});
    }
};
