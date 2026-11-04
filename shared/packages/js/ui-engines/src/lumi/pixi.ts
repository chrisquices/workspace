import {autoDetectRenderer, CanvasSource, Container, Graphics, Particle, ParticleContainer, Texture} from 'pixi.js';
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
    const dust = new ParticleContainer({dynamicProperties: {position: true, vertex: true, color: true, rotation: false}});
    const face = new Graphics();
    let texture: Texture | null = null;
    let outline: readonly number[] | null = null;
    let destroyed = false;

    function syncSize(width: number, height: number, resolution: number): void {
        if (destroyed) return;
        renderer.resize(width, height, resolution);
    }

    function applyFrame(frame: Readonly<LumiRenderFrame>): void {
        if (destroyed) return;
        renderer.background.color = frame.backgroundColor;
        character.position.set(frame.x, frame.y);
        character.scale.set(frame.scaleX, frame.scaleY);
        character.rotation = frame.rotation;

        if (outline !== frame.outline) {
            surface.clear().poly([...frame.outline], true).fill(0xffffff);
            outline = frame.outline;
        }

        surface.tint = frame.characterColor;
        surface.alpha = frame.solidity;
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
        scene.destroy({children: true});
        texture?.destroy(true);
        texture = null;
        renderer.destroy();
    }

    try {
        scene.addChild(character);
        character.addChild(surface, dust, face);
        return {resize: syncSize, render: applyFrame, destroy: destroy};
    } catch (error) {
        destroy();
        throw error;
    }
}
