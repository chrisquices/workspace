import {autoDetectRenderer, CanvasSource, Container, Graphics, Particle, ParticleContainer, Sprite, Texture} from 'pixi.js';
import type {LumiRenderer, LumiRendererOptions, LumiRenderFrame} from 'workspace-packages/ui-engines/lumi/types';

/** Pixi owns drawing resources only; geometry, expressions, timing, and motion belong to Lumi. */
export async function loadLumiPixiRenderer(options: LumiRendererOptions): Promise<LumiRenderer> {
    const renderer = await autoDetectRenderer({
        canvas: options.canvas,
        preference: ['webgl'],
        width: options.width,
        height: options.height,
        resolution: options.resolution,
        antialias: true,
        autoDensity: false,
    });
    const scene = new Container();
    const character = new Container();
    const surface = new Graphics();
    const composite = new Sprite();
    const compositeCanvas = options.canvas.ownerDocument.createElement('canvas');
    const compositeContext = compositeCanvas.getContext('2d');
    const dust = new ParticleContainer({dynamicProperties: {position: true, vertex: true, color: true, rotation: false}});
    const face = new Graphics();
    let texture: Texture | null = null;
    let outline: readonly number[] | null = null;
    let compositeTexture: Texture | null = null;
    let previousParts: LumiRenderFrame['parts'] | null = null;
    let previousMatrices: number[] = [];
    let compositeResolution = options.resolution;
    let destroyed = false;

    function syncSize(width: number, height: number, resolution: number): void {
        if (destroyed) return;
        compositeResolution = resolution;
        renderer.resize(width, height, resolution);
    }

    function applyFrame(frame: Readonly<LumiRenderFrame>): void {
        if (destroyed) return;
        renderer.background.color = frame.backgroundColor;
        character.position.set(frame.x, frame.y);
        character.scale.set(frame.scaleX, frame.scaleY);
        character.rotation = frame.rotation;

        if (outline !== frame.outline && frame.parts.length === 0) {
            surface.clear().poly([...frame.outline], true).fill(0xffffff);
            outline = frame.outline;
        }

        surface.tint = frame.characterColor;
        surface.alpha = frame.solidity;
        surface.visible = frame.parts.length === 0;
        composite.visible = frame.parts.length > 0 && frame.solidity > 0;
        composite.tint = frame.characterColor;
        composite.alpha = frame.solidity;

        if (composite.visible) {
            syncComposite(frame);
        }

        dust.tint = frame.characterColor;
        dust.alpha = 1 - frame.solidity;
        dust.visible = frame.solidity < 1;

        if (dust.visible) {
            syncParticles(frame);
        }

        face.clear();

        for (const eye of frame.eyes) {
            face.poly([...eye], true);
        }

        face.fill(frame.backgroundColor);
        face.alpha = frame.solidity;
        renderer.render(scene);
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
        const resized = compositeCanvas.width !== pixelWidth || compositeCanvas.height !== pixelHeight;
        const changed = resized || !compositeTexture || previousParts !== frame.parts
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

        compositeTexture!.source.update();
        composite.position.set(bounds.left - 1, bounds.top - 1);
        composite.width = logicalWidth;
        composite.height = logicalHeight;
        previousParts = frame.parts;
        previousMatrices = matrices;
    }

    function syncParticles(frame: Readonly<LumiRenderFrame>): void {
        if (!texture) {
            const source = options.canvas.ownerDocument.createElement('canvas');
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
        outline = null;
        previousParts = null;
        previousMatrices = [];
        scene.destroy({children: true});
        compositeTexture?.destroy(true);
        compositeTexture = null;
        compositeCanvas.width = 1;
        compositeCanvas.height = 1;
        texture?.destroy(true);
        texture = null;
        renderer.destroy();
    }

    try {
        scene.addChild(character);
        character.addChild(surface, composite, dust, face);
        return {resize: syncSize, render: applyFrame, destroy: destroy};
    } catch (error) {
        destroy();
        throw error;
    }
}
