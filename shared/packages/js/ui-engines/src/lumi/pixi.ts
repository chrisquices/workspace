import {autoDetectRenderer, CanvasSource, Container, Particle, ParticleContainer, Sprite, Texture} from 'pixi.js';
import type {LumiRenderer, LumiRendererOptions, LumiRenderFrame, LumiSceneFrame} from 'workspace-packages/ui-engines/lumi/types';

/** One GPU renderer; each object owns an isolated surface and particle layer. */
export async function loadLumiPixiRenderer(options: LumiRendererOptions): Promise<LumiRenderer> {
    const renderer = await autoDetectRenderer({
        canvas: options.canvas, preference: ['webgl'], width: options.width, height: options.height,
        resolution: options.resolution, antialias: true, autoDensity: false, backgroundAlpha: 0,
    });
    const stage = new Container();
    const objects = new Map<string, ReturnType<typeof getPixiObject>>();
    let resolution = options.resolution;
    let destroyed = false;

    function syncSize(width: number, height: number, density: number): void {
        if (destroyed) return;
        resolution = density;
        renderer.resize(width, height, density);
    }

    function applyFrame(frame: Readonly<LumiSceneFrame>): void {
        if (destroyed) return;
        renderer.background.color = frame.backgroundColor;
        renderer.background.alpha = frame.backgroundAlpha;
        const present = new Set(frame.objects.map(function (object) {return object.id;}));
        for (const id of objects.keys()) if (!present.has(id)) removeObject(id);

        for (let index = 0; index < frame.objects.length; index++) {
            const entry = frame.objects[index];
            let object = objects.get(entry.id);

            if (!object) {
                object = getPixiObject(options.canvas, resolution);
                objects.set(entry.id, object);
                stage.addChild(object.container);
            }

            stage.setChildIndex(object.container, index);
            object.render(entry.frame, resolution);
        }

        renderer.render(stage);
    }

    function removeObject(id: string): void {
        if (destroyed) return;
        const object = objects.get(id);
        if (!object) return;
        objects.delete(id);
        stage.removeChild(object.container);
        object.destroy();
    }

    function destroy(): void {
        if (destroyed) return;
        for (const id of objects.keys()) removeObject(id);
        destroyed = true;
        stage.destroy({children: true});
        renderer.destroy();
    }

    return {resize: syncSize, render: applyFrame, removeObject: removeObject, destroy: destroy};
}

function getPixiObject(canvas: HTMLCanvasElement, resolution: number) {
    const character = new Container();
    const composite = new Sprite();
    const compositeCanvas = canvas.ownerDocument.createElement('canvas');
    const compositeContext = compositeCanvas.getContext('2d');
    const dust = new ParticleContainer({dynamicProperties: {position: true, vertex: true, color: true, rotation: false}});
    let texture: Texture | null = null;
    let previousOutline: readonly number[] | null = null;
    let compositeTexture: Texture | null = null;
    let previousParts: LumiRenderFrame['parts'] | null = null;
    let previousMatrices: number[] = [];
    let compositeResolution = resolution;
    let destroyed = false;

    function applyFrame(frame: Readonly<LumiRenderFrame>, density: number): void {
        if (destroyed) return;
        compositeResolution = density;
        character.position.set(frame.x, frame.y);
        character.scale.set(frame.scaleX, frame.scaleY);
        character.rotation = frame.rotation;
        composite.visible = frame.solidity > 0;
        composite.tint = frame.characterColor;
        composite.alpha = frame.solidity;
        if (composite.visible) syncComposite(frame);
        dust.tint = frame.characterColor;
        dust.alpha = 1 - frame.solidity;
        dust.visible = frame.solidity < 1;
        if (dust.visible) syncParticles(frame);
    }

    function applyContour(contour: readonly number[]): void {
        if (!compositeContext || contour.length < 6) return;
        compositeContext.beginPath();
        compositeContext.moveTo(contour[0], contour[1]);
        for (let index = 2; index < contour.length; index += 2) compositeContext.lineTo(contour[index], contour[index + 1]);
        compositeContext.closePath();
        compositeContext.fill();
    }

    function syncComposite(frame: Readonly<LumiRenderFrame>): void {
        if (!compositeContext) {
            throw new Error(`Lumi needs a 2D canvas to composite generated paths.`);
        }

        const bounds = frame.surfaceBounds;
        const logicalWidth = Math.max(0.001, bounds.right - bounds.left + 2);
        const logicalHeight = Math.max(0.001, bounds.bottom - bounds.top + 2);
        const density = Math.max(frame.scaleX, frame.scaleY) * compositeResolution;
        const pixelWidth = Math.max(1, Math.min(2048, 2 ** Math.ceil(Math.log2(Math.max(1, logicalWidth * density)))));
        const pixelHeight = Math.max(1, Math.min(2048, 2 ** Math.ceil(Math.log2(Math.max(1, logicalHeight * density)))));
        const matrices = [bounds.left, bounds.top, bounds.right, bounds.bottom];
        for (const part of frame.parts) matrices.push(...part.matrix);
        for (const eye of frame.eyes) matrices.push(...eye);
        const resized = compositeCanvas.width !== pixelWidth || compositeCanvas.height !== pixelHeight;
        const changed = resized || !compositeTexture || previousOutline !== frame.outline || previousParts !== frame.parts
            || matrices.length !== previousMatrices.length || matrices.some(function (value, index) {return value !== previousMatrices[index];});

        if (!changed) return;

        if (resized || !compositeTexture) {
            compositeCanvas.width = pixelWidth;
            compositeCanvas.height = pixelHeight;
            compositeTexture?.destroy(true);
            compositeTexture = new Texture({source: new CanvasSource({resource: compositeCanvas})});
            composite.texture = compositeTexture;
        }

        const dx = pixelWidth / logicalWidth;
        const dy = pixelHeight / logicalHeight;
        compositeContext.setTransform(1, 0, 0, 1, 0, 0);
        compositeContext.clearRect(0, 0, pixelWidth, pixelHeight);
        compositeContext.fillStyle = '#ffffff';

        for (const part of frame.parts) {
            const matrix = part.matrix;
            compositeContext.setTransform(matrix[0] * dx, matrix[1] * dy, matrix[2] * dx, matrix[3] * dy,
                (matrix[4] - bounds.left + 1) * dx, (matrix[5] - bounds.top + 1) * dy);

            for (const path of part.paths) {
                compositeContext.globalCompositeOperation = path.paint === 'body' ? 'source-over' : 'destination-out';
                compositeContext.beginPath();
                compositeContext.moveTo(path.points[0].x, path.points[0].y);
                for (let index = 1; index < path.points.length; index++) compositeContext.lineTo(path.points[index].x, path.points[index].y);
                compositeContext.closePath();
                compositeContext.fill();
            }
        }

        if (frame.parts.length === 0) {
            compositeContext.setTransform(dx, 0, 0, dy, (1 - bounds.left) * dx, (1 - bounds.top) * dy);
            compositeContext.globalCompositeOperation = 'source-over';
            applyContour(frame.outline);
            compositeContext.globalCompositeOperation = 'destination-out';
            for (const eye of frame.eyes) applyContour(eye);
        }

        compositeTexture!.source.update();
        composite.position.set(bounds.left - 1, bounds.top - 1);
        composite.width = logicalWidth;
        composite.height = logicalHeight;
        previousOutline = frame.outline;
        previousParts = frame.parts;
        previousMatrices = matrices;
    }

    function syncParticles(frame: Readonly<LumiRenderFrame>): void {
        if (!texture) {
            const source = canvas.ownerDocument.createElement('canvas');
            source.width = 16;
            source.height = 16;
            const context = source.getContext('2d');

            if (!context) {
                throw new Error(`Lumi needs a 2D canvas to create its particle texture.`);
            }

            context.fillStyle = '#ffffff';
            context.beginPath();
            context.arc(8, 8, 7, 0, Math.PI * 2);
            context.fill();
            texture = new Texture({source: new CanvasSource({resource: source})});
        }

        if (dust.particleChildren.length !== frame.particles.length) {
            dust.removeParticles();

            for (let index = 0; index < frame.particles.length; index++) {
                dust.addParticle(new Particle({texture: texture, anchorX: 0.5, anchorY: 0.5}));
            }
        }

        for (let index = 0; index < frame.particles.length; index++) {
            const grain = frame.particles[index];
            const particle = dust.particleChildren[index] as Particle;
            particle.x = grain.x;
            particle.y = grain.y;
            particle.scaleX = grain.radius / 7;
            particle.scaleY = grain.radius / 7;
            particle.alpha = grain.alpha;
        }
    }

    function destroy(): void {
        if (destroyed) return;
        destroyed = true;
        previousParts = null;
        previousOutline = null;
        previousMatrices = [];
        character.destroy({children: true});
        compositeTexture?.destroy(true);
        compositeTexture = null;
        compositeCanvas.width = 1;
        compositeCanvas.height = 1;
        texture?.destroy(true);
        texture = null;
    }

    character.addChild(composite, dust);
    return {container: character, render: applyFrame, destroy: destroy};
}
