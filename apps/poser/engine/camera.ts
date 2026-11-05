import {MathUtils, OrthographicCamera, PerspectiveCamera, Vector3} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {CameraState, Projection, View} from '#poser/engine/types.ts';

export function getCameraController(canvas: HTMLCanvasElement, changed: () => void) {
    const perspective = new PerspectiveCamera(40, 1, 0.001, 1000000);
    const orthographic = new OrthographicCamera(-2, 2, 2, -2, 0.001, 1000000);
    let active: PerspectiveCamera | OrthographicCamera = perspective;
    let span = 4;
    let aspect = 1;
    let sceneRadius = 2;
    perspective.position.set(3, 2, 4);
    const orbit = new OrbitControls<PerspectiveCamera | OrthographicCamera>(active, canvas);
    orbit.target.set(0, 1, 0);
    orbit.enableDamping = false;
    orbit.minDistance = 0.001;
    orbit.maxDistance = 100000;
    orbit.minZoom = 0.00001;
    orbit.maxZoom = 100000;
    orbit.update();
    orbit.addEventListener('change', handleChange);

    function handleChange(): void {
        const distance = active.position.distanceTo(orbit.target);
        const near = Math.max(Math.min(distance, sceneRadius) / 1000, 0.000001);
        const far = Math.max(distance * 4, sceneRadius * 20, 1);
        perspective.near = near;
        perspective.far = far;
        orthographic.near = near;
        orthographic.far = far;
        perspective.updateProjectionMatrix();
        orthographic.updateProjectionMatrix();
        changed();
    }

    function resize(width: number, height: number): void {
        aspect = width / height;
        perspective.aspect = aspect;
        perspective.updateProjectionMatrix();
        orthographic.left = -span * aspect / 2;
        orthographic.right = span * aspect / 2;
        orthographic.top = span / 2;
        orthographic.bottom = -span / 2;
        orthographic.updateProjectionMatrix();
    }

    function getState(): CameraState {
        return {projection: active === perspective ? 'perspective' : 'orthographic', position: active.position.toArray(),
            target: orbit.target.toArray(), fov: perspective.fov, span: span / orthographic.zoom};
    }

    function setProjection(projection: Projection): void {
        const next = projection === 'perspective' ? perspective : orthographic;

        if (active === next) return;

        const offset = active.position.clone().sub(orbit.target);

        if (next === orthographic) {
            span = 2 * offset.length() * Math.tan(MathUtils.degToRad(perspective.fov / 2));
            orthographic.zoom = 1;
        } else {
            offset.setLength((span / orthographic.zoom) / (2 * Math.tan(MathUtils.degToRad(perspective.fov / 2))));
        }

        next.position.copy(orbit.target).add(offset);
        next.quaternion.copy(active.quaternion);
        active = next;
        orbit.object = active;
        resize(aspect, 1);
        orbit.update();
        changed();
    }

    function setState(state: CameraState): void {
        perspective.fov = state.fov;
        span = state.span;
        orthographic.zoom = 1;
        active = state.projection === 'perspective' ? perspective : orthographic;
        active.position.fromArray(state.position);
        orbit.object = active;
        orbit.target.fromArray(state.target);
        resize(aspect, 1);
        orbit.update();
        changed();
    }

    function frame(center: Vector3, radius: number): void {
        sceneRadius = radius;
        const direction = active.position.clone().sub(orbit.target).normalize();
        const vertical = MathUtils.degToRad(perspective.fov / 2);
        const horizontal = Math.atan(Math.tan(vertical) * aspect);
        const distance = radius / Math.sin(Math.min(vertical, horizontal)) * 1.2;
        active.position.copy(center).addScaledVector(direction, Math.max(distance, 0.01));
        orbit.target.copy(center);
        span = radius * 2.4 / Math.min(1, aspect);
        orthographic.zoom = 1;
        resize(aspect, 1);
        orbit.update();
        changed();
    }

    function setView(view: View): void {
        const directions: Record<View, [number, number, number]> = {
            front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0],
            top: [0, 1, 0.00001], bottom: [0, -1, 0.00001], 'three-quarter': [1, 0.5, 1],
        };
        const distance = active.position.distanceTo(orbit.target);
        active.position.copy(orbit.target).add(new Vector3(...directions[view]).normalize().multiplyScalar(distance));
        orbit.update();
        changed();
    }

    function setFov(value: number): void {
        perspective.fov = value;
        perspective.updateProjectionMatrix();
        changed();
    }

    function destroy(): void {
        orbit.removeEventListener('change', handleChange);
        orbit.dispose();
    }

    return {get active() {
        return active;
    }, orbit: orbit, resize: resize, getState: getState, setState: setState,
    setProjection: setProjection, frame: frame, setView: setView, setFov: setFov, destroy: destroy};
}
