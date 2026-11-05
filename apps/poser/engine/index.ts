import {Box3, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, GridHelper, Group, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Object3D, Raycaster, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer} from 'three';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
import {callConsumer, createErrorReporter} from 'workspace-packages/ui-engines/shared/core';
import {disposeObject, readGLB, writeGLB} from '#poser/engine/assets.ts';
import {getCameraController} from '#poser/engine/camera.ts';
import {solveTargets} from '#poser/engine/ik.ts';
import {buildModel, constrainJoint, getAngles, installRig, restorePose, setAngles, snapshotPose, updateCorrectives, validatePose, validateRig} from '#poser/engine/rig.ts';
import {finite, identifier, parseCamera, parseDocument, parsePose, parseRig, vector} from '#poser/engine/validation.ts';
import type {CameraState, EditSnapshot, JointLimit, ModelRuntime, ModelSource, Pose, PoserConfig, PoserEngine, PoserState, Projection, RigDefinition, Tool, Vector, View, WorkspaceDocument} from '#poser/engine/types.ts';

export type * from '#poser/engine/types.ts';

/** A host owns one editor instance. The returned API has no dependency on Vue or the playground UI. */
export function createPoser({element, config = {}}: {element: HTMLElement; config?: PoserConfig}): PoserEngine {

    // region --- Configuration
    if (!element || element.nodeType !== 1 || !element.ownerDocument.defaultView) {
        throw new TypeError('element must be a connected browser host element.');
    }

    const background = config.background ?? '#14171b';

    if (!/^#[0-9a-f]{6}$/i.test(background)) {
        throw new TypeError('background must be a six-digit hexadecimal color.');
    }

    const pixelRatio = finite(config.pixelRatio ?? Math.min(element.ownerDocument.defaultView.devicePixelRatio, 2), 'pixelRatio', 0.5, 3);
    const historyLimit = finite(config.historyLimit ?? 100, 'historyLimit', 2, 500);

    if (!Number.isInteger(historyLimit)) {
        throw new TypeError('historyLimit must be an integer from 2 to 500.');
    }

    for (const callback of [config.onChange, config.onError]) {
        if (callback !== undefined && typeof callback !== 'function') {
            throw new TypeError('onChange and onError must be functions when provided.');
        }
    }

    // endregion

    // region --- State
    const hostWindow = element.ownerDocument.defaultView;
    const document = element.ownerDocument;
    const listeners = new Set<(state: PoserState) => void>();
    const reportError = createErrorReporter(config.onError);
    let model: ModelRuntime | null = null;
    let destroyed = false;
    let loading = false;
    let contextLost = false;
    let loadRevision = 0;
    let exportsInFlight = 0;
    const retiredModels = new Set<Object3D>();
    let pendingFrame: number | null = null;
    let selected: string | null = null;
    let tool: Tool = 'rotate';
    let skeletonVisible = true;
    let history: EditSnapshot[] = [];
    let historyIndex = -1;
    let editing: EditSnapshot | null = null;
    let lastNotification = '';
    let pointerStart: Vector2 | null = null;
    let pointerUsedGizmo = false;
    const markers = new Map<string, Mesh>();
    const scene = new Scene();
    scene.background = new Color(background);
    const renderer = new WebGLRenderer({antialias: true, alpha: false});
    renderer.setPixelRatio(pixelRatio);
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    const camera = getCameraController(canvas, cameraChanged);
    const gizmo = new TransformControls(camera.active, canvas);
    const gizmoHelper = gizmo.getHelper();
    const targetHandle = new Object3D();
    const helpers = new Group();
    const grid = new GridHelper(10, 50, '#50545b', '#292e35');
    const skeletonGeometry = new BufferGeometry();
    skeletonGeometry.setAttribute('position', new Float32BufferAttribute([], 3));
    skeletonGeometry.setDrawRange(0, 0);
    const skeletonLines = new LineSegments(skeletonGeometry, new LineBasicMaterial({color: '#8ca5ac', depthTest: false, transparent: true, opacity: 0.8}));
    const markerGeometry = new SphereGeometry(1, 12, 8);
    const markerMaterial = new MeshBasicMaterial({color: '#9fb4b9', depthTest: false});
    const selectedMaterial = new MeshBasicMaterial({color: '#f6be70', depthTest: false});
    const targetMaterial = new MeshBasicMaterial({color: '#70dac3', depthTest: false, wireframe: true});
    const targetMarker = new Mesh(markerGeometry, targetMaterial);
    const poleMarker = new Mesh(markerGeometry, new MeshBasicMaterial({color: '#b2a0e7', depthTest: false, wireframe: true}));
    const raycaster = new Raycaster();
    const observer = new ResizeObserver(resize);

    // endregion

    // region --- Error Handling
    function fail(id: string, error: unknown): false {
        reportError(id, error instanceof Error ? error.message : 'The operation could not complete.', error);

        return false;
    }

    function guard(action: () => void): boolean {
        if (destroyed || loading) return false;

        try {
            action();

            return true;
        } catch (error) {
            return fail('operation-failed', error);
        }
    }

    // endregion

    // region --- State Notifications
    function getState(): PoserState {
        return {status: destroyed ? 'destroyed' : contextLost ? 'context-lost' : loading ? 'loading' : model ? 'ready' : 'empty',
            model: model ? {id: model.id, label: model.label, meshes: model.meshes.length, vertices: model.vertices} : null,
            selected: selected, tool: tool,
            bones: model ? [...model.joints.values()].map(function (joint) {
                return {id: joint.id, label: joint.bone.name || joint.id, parent: joint.parent, depth: joint.depth,
                    rotation: getAngles(joint), limit: structuredClone(model!.rig.limits[joint.id] ?? null)};
            }) : [],
            morphs: model ? [...model.morphs.values()].map(function (morph) {
                return {id: morph.id, label: morph.label, value: morph.mesh.morphTargetInfluences![morph.index],
                    driven: model!.rig.correctives.some(function (correction) {
                        return correction.morph === morph.id;
                    })};
            }) : [],
            chains: model ? [...model.chains].map(function ([id, chain]) {
                return {id: id, label: chain.definition.label, end: chain.definition.end, position: chain.target.toArray(),
                    pole: chain.pole.toArray(), enabled: chain.enabled, error: chain.error};
            }) : [],
            root: model?.container.position.toArray() ?? [0, 0, 0], camera: camera.getState(),
            skeleton: skeletonVisible, grid: grid.visible, canUndo: historyIndex > 0, canRedo: historyIndex < history.length - 1};
    }

    function notify(): void {
        if (destroyed) return;

        const state = getState();
        const serialized = JSON.stringify(state);

        if (serialized === lastNotification) return;

        lastNotification = serialized;

        if (config.onChange) {
            callConsumer(config.onChange, structuredClone(state));
        }

        for (const listener of listeners) {
            callConsumer(listener, structuredClone(state));
        }
    }

    function subscribe(listener: (state: PoserState) => void): () => void {
        if (destroyed) return function () {};

        listeners.add(listener);
        callConsumer(listener, getState());

        return function () {
            listeners.delete(listener);
        };
    }

    // endregion

    // region --- Rendering
    function invalidate(): void {
        if (destroyed || pendingFrame !== null || document.hidden || contextLost) {
            return;
        }

        pendingFrame = hostWindow.requestAnimationFrame(function () {
            pendingFrame = null;

            if (destroyed || contextLost) return;

            try {
                render();
                notify();
            } catch (error) {
                fail('render-failed', error);
            }
        });
    }

    function refreshHelpers(): void {
        helpers.visible = skeletonVisible;
        skeletonLines.visible = skeletonVisible;
        targetMarker.visible = false;
        poleMarker.visible = false;

        if (!model) return;

        model.container.updateMatrixWorld(true);
        const points: Vector3[] = [];
        const scale = model.size * 0.006;

        for (const [id, joint] of model.joints) {
            const position = joint.bone.getWorldPosition(new Vector3());
            const marker = markers.get(id)!;
            marker.position.copy(position);
            marker.scale.setScalar(scale * (id === selected ? 1.5 : 1));
            marker.material = id === selected ? selectedMaterial : markerMaterial;

            if (joint.parent) {
                points.push(position, model.joints.get(joint.parent)!.bone.getWorldPosition(new Vector3()));
            }
        }

        if (skeletonGeometry.getAttribute('position')?.count !== points.length) {
            skeletonGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(points.length * 3), 3));
        }

        skeletonGeometry.setFromPoints(points);
        skeletonGeometry.setDrawRange(0, points.length);
        skeletonGeometry.computeBoundingSphere();
        const chain = selectedChain();

        if (chain) {
            targetMarker.visible = true;
            poleMarker.visible = tool === 'pole' || tool === 'target';
            targetMarker.position.copy(chain.target);
            poleMarker.position.copy(chain.pole);
            targetMarker.scale.setScalar(scale * 2.5);
            poleMarker.scale.setScalar(scale * 2);
        }
    }

    function render(): void {
        if (element.clientWidth === 0 || element.clientHeight === 0) {
            return;
        }

        refreshHelpers();
        gizmo.camera = camera.active;
        renderer.render(scene, camera.active);
    }

    function resize(): void {
        if (destroyed || !element.clientWidth || !element.clientHeight) {
            return;
        }

        renderer.setSize(element.clientWidth, element.clientHeight, false);
        camera.resize(element.clientWidth, element.clientHeight);
        invalidate();
    }

    function cameraChanged(): void {
        invalidate();
    }

    // endregion

    // region --- History
    function snapshot(): EditSnapshot {
        return {rig: structuredClone(model!.rig), pose: snapshotPose(model!)};
    }

    function restore(snapshot: EditSnapshot): void {
        installRig(model!, snapshot.rig);
        restorePose(model!, snapshot.pose);
        updateModel(false);
    }

    function beginEdit(): void {
        if (destroyed || loading || !model || editing) return;

        editing = snapshot();
    }

    function endEdit(): void {
        if (destroyed || !model || !editing) return;

        const current = snapshot();
        const previous = editing;
        editing = null;

        if (JSON.stringify(previous) !== JSON.stringify(current)) {
            history = history.slice(0, historyIndex + 1);
            history.push(current);

            if (history.length > historyLimit) history.shift();

            historyIndex = history.length - 1;
        }

        invalidate();
    }

    function cancelEdit(): void {
        if (destroyed || !editing || !model) return;

        const previous = editing;
        editing = null;
        restore(previous);
    }

    function edit(action: () => void): boolean {
        if (destroyed || loading || !model) return false;

        const automatic = !editing;
        const previous = snapshot();

        if (automatic) beginEdit();

        try {
            action();
            updateModel();

            if (automatic) endEdit();

            return true;
        } catch (error) {
            restore(previous);

            if (automatic) editing = null;

            return fail('edit-failed', error);
        }
    }

    function undo(): void {
        if (destroyed || loading || !model || gizmo.dragging) {
            return;
        }

        endEdit();

        if (historyIndex <= 0) return;

        restore(history[--historyIndex]);
    }

    function redo(): void {
        if (destroyed || loading || !model || gizmo.dragging) {
            return;
        }

        endEdit();

        if (historyIndex >= history.length - 1) return;

        restore(history[++historyIndex]);
    }

    // endregion

    // region --- Models
    function clearModel(): void {
        gizmo.dragging = false;
        camera.orbit.enabled = true;
        gizmo.detach();
        editing = null;
        selected = null;
        markers.clear();
        helpers.clear();

        if (model) {
            model.container.removeFromParent();

            if (exportsInFlight > 0) retiredModels.add(model.container);
            else disposeObject(model.container);
        }

        model = null;
        history = [];
        historyIndex = -1;
        skeletonGeometry.setDrawRange(0, 0);
        targetMarker.visible = false;
        poleMarker.visible = false;
    }

    function adopt(source: ModelSource): void {
        identifier(source.id, 'Model id');
        identifier(source.label, 'Model label');

        if (!source.root?.isObject3D || source.root.parent) {
            throw new TypeError('Model root must be an unattached Three.js Object3D.');
        }

        const candidate = buildModel(source);
        clearModel();
        model = candidate;
        scene.add(model.container);

        for (const id of model.joints.keys()) {
            const marker = new Mesh(markerGeometry, markerMaterial);
            marker.userData.boneId = id;
            marker.renderOrder = 100;
            helpers.add(marker);
            markers.set(id, marker);
        }

        const center = bounds().getCenter(new Vector3());
        grid.position.set(center.x, bounds().min.y, center.z);
        grid.scale.setScalar(model.size / 3);
        updateModel();
        history = [snapshot()];
        historyIndex = 0;
        frame();
    }

    function loadModel(source: ModelSource): boolean {
        if (destroyed || gizmo.dragging) return false;

        loadRevision++;
        loading = false;
        gizmo.enabled = true;

        return guard(function () {
            adopt(source);
        });
    }

    async function loadGLB(file: File): Promise<boolean> {
        if (destroyed || gizmo.dragging) return false;

        endEdit();
        const revision = ++loadRevision;
        loading = true;
        gizmo.enabled = false;
        invalidate();
        let source: ModelSource | null = null;

        try {
            source = await readGLB(file);

            if (destroyed || revision !== loadRevision) {
                disposeObject(source.root);

                return false;
            }

            adopt(source);

            return true;
        } catch (error) {
            if (source) disposeObject(source.root);

            if (destroyed || revision !== loadRevision) return false;

            return fail('model-load-failed', error);
        } finally {
            if (!destroyed && revision === loadRevision) {
                loading = false;
                gizmo.enabled = true;
                attachGizmo();
                invalidate();
            }
        }
    }

    function clear(): void {
        if (destroyed) return;

        loadRevision++;
        loading = false;
        gizmo.enabled = true;
        clearModel();
        invalidate();
    }

    function bounds(): Box3 {
        const result = new Box3();

        if (model) {
            model.container.updateMatrixWorld(true);
            result.setFromObject(model.container, true);

            for (const joint of model.joints.values()) {
                result.expandByPoint(joint.bone.getWorldPosition(new Vector3()));
            }
        }

        if (result.isEmpty()) {
            result.set(new Vector3(-0.5, 0, -0.5), new Vector3(0.5, 2, 0.5));
        }

        return result;
    }

    // endregion

    // region --- Pose Editing
    function updateModel(solve = true): void {
        if (!model) return;

        if (solve) {
            solveTargets(model);
        } else {
            for (const chain of model.chains.values()) {
                const end = model.joints.get(chain.definition.end)!.bone;
                chain.error = chain.enabled ? end.getWorldPosition(new Vector3()).distanceTo(chain.target) : 0;
            }
        }

        updateCorrectives(model);
        model.container.updateMatrixWorld(true);
        attachGizmo();
        invalidate();
    }

    function requireBone(id: string) {
        const joint = model?.joints.get(id);

        if (!joint) {
            throw new TypeError('Select a bone belonging to the active model.');
        }

        return joint;
    }

    function releaseJointTargets(id: string): void {
        for (const chain of model!.chains.values()) {
            if ([chain.definition.root, chain.definition.middle].includes(id)) {
                chain.enabled = false;
            }
        }
    }

    function setRotation(id: string, angles: Vector): boolean {
        return edit(function () {
            requireBone(id);
            vector(angles, 'Joint rotation');
            releaseJointTargets(id);
            setAngles(model!, id, angles);
        });
    }

    function setRootPosition(position: Vector): boolean {
        return edit(function () {
            model!.container.position.fromArray(vector(position, 'Root position'));
        });
    }

    function setMorph(id: string, value: number): boolean {
        return edit(function () {
            if (!model!.morphs.has(id)) {
                throw new TypeError('Morph must belong to the active model.');
            }

            if (model!.rig.correctives.some(function (item) {
                return item.morph === id;
            })) {
                throw new TypeError('This morph is controlled by a corrective rule. Edit the rig to change its driver.');
            }

            model!.morphValues.set(id, finite(value, 'Morph value'));
        });
    }

    function setLimit(id: string, limit: JointLimit | null): boolean {
        return edit(function () {
            requireBone(id);
            const rig = structuredClone(model!.rig);

            if (limit) rig.limits[id] = limit;
            else delete rig.limits[id];

            const validated = parseRig(rig);
            validateRig(model!, validated);
            installRig(model!, validated);
            constrainJoint(model!, id);
        });
    }

    function getPose(): Pose | null {
        return model && !destroyed ? snapshotPose(model) : null;
    }

    function applyPose(input: unknown): boolean {
        return edit(function () {
            const pose = parsePose(input);
            validatePose(model!, pose);
            restorePose(model!, pose);

            for (const id of model!.joints.keys()) constrainJoint(model!, id);
        });
    }

    function getRig(): RigDefinition | null {
        return model && !destroyed ? structuredClone(model.rig) : null;
    }

    function applyRig(input: unknown): boolean {
        return edit(function () {
            const rig = parseRig(input);
            validateRig(model!, rig);
            installRig(model!, rig);

            for (const id of model!.joints.keys()) constrainJoint(model!, id);
        });
    }

    function getDocument(): WorkspaceDocument | null {
        if (!model || destroyed) return null;

        return {format: 'poser-scene/1', model: model.id, rig: structuredClone(model.rig), pose: snapshotPose(model), camera: camera.getState()};
    }

    function applyDocument(input: unknown): boolean {
        return edit(function () {
            const saved = parseDocument(input);

            if (saved.model !== model!.id) {
                throw new TypeError('Load the model used by this scene first.');
            }

            validateRig(model!, saved.rig);
            validatePose(model!, saved.pose, saved.rig);
            installRig(model!, saved.rig);
            restorePose(model!, saved.pose);

            for (const id of model!.joints.keys()) constrainJoint(model!, id);

            camera.setState(saved.camera);
        });
    }

    function resetBone(id: string): void {
        edit(function () {
            const joint = requireBone(id);
            releaseJointTargets(id);
            joint.bone.quaternion.copy(joint.rest);
            constrainJoint(model!, id);
        });
    }

    function resetPose(): void {
        edit(function () {
            for (const chain of model!.chains.values()) chain.enabled = false;

            for (const joint of model!.joints.values()) {
                joint.bone.quaternion.copy(joint.rest);
                constrainJoint(model!, joint.id);
            }

            model!.container.position.set(0, 0, 0);
            model!.container.quaternion.identity();
            model!.container.scale.setScalar(1);

            for (const morph of model!.morphs.values()) model!.morphValues.set(morph.id, morph.rest);

            model!.container.updateMatrixWorld(true);

            for (const chain of model!.chains.values()) {
                const end = model!.joints.get(chain.definition.end)!.bone;
                chain.target.copy(end.getWorldPosition(new Vector3()));
                chain.pole.copy(model!.container.localToWorld(new Vector3(...chain.definition.pole)));
            }
        });
    }

    // endregion

    // region --- IK Targets
    function selectedChain() {
        return model ? [...model.chains.values()].find(function (chain) {
            return chain.definition.end === selected;
        }) : undefined;
    }

    function addChain(endId: string): boolean {
        return edit(function () {
            const end = requireBone(endId);
            const middle = end.parent ? model!.joints.get(end.parent) : null;
            const root = middle?.parent ? model!.joints.get(middle.parent) : null;

            if (!root || !middle) {
                throw new TypeError('Choose an end bone with two parent bones.');
            }

            if (model!.rig.chains.some(function (chain) {
                return chain.end === endId;
            })) {
                throw new TypeError('This bone already has an IK target.');
            }

            model!.container.updateMatrixWorld(true);
            const start = model!.container.worldToLocal(root.bone.getWorldPosition(new Vector3()));
            const joint = model!.container.worldToLocal(middle.bone.getWorldPosition(new Vector3()));
            const finish = model!.container.worldToLocal(end.bone.getWorldPosition(new Vector3()));
            const direction = finish.clone().sub(start).normalize();
            const bend = joint.clone().sub(start);
            bend.addScaledVector(direction, -bend.dot(direction));

            if (bend.lengthSq() < 0.00001) {
                bend.set(0, 0, 1).addScaledVector(direction, -direction.z);

                if (bend.lengthSq() < 0.00001) bend.set(1, 0, 0);
            }

            const pole = joint.clone().addScaledVector(bend.normalize(), start.distanceTo(joint));
            const rig = structuredClone(model!.rig);
            rig.chains.push({id: `ik-${endId}`, label: end.bone.name || endId, root: root.id,
                middle: middle.id, end: endId, pole: pole.toArray()});
            validateRig(model!, rig);
            installRig(model!, rig);
            selected = endId;
            tool = 'target';
        });
    }

    function removeChain(id: string): boolean {
        return edit(function () {
            const rig = structuredClone(model!.rig);
            rig.chains = rig.chains.filter(function (chain) {
                return chain.id !== id;
            });
            installRig(model!, rig);
        });
    }

    function setTarget(id: string, position: Vector, pole?: Vector): boolean {
        return edit(function () {
            const chain = model!.chains.get(id);

            if (!chain) {
                throw new TypeError('Choose an existing IK target.');
            }

            const targetPosition = vector(position, 'Target position');
            const polePosition = pole ? vector(pole, 'Bend direction') : null;
            chain.target.fromArray(targetPosition);

            if (polePosition) chain.pole.fromArray(polePosition);

            chain.enabled = true;
        });
    }

    function enableTarget(id: string, enabled: boolean): boolean {
        return edit(function () {
            const chain = model!.chains.get(id);

            if (!chain || typeof enabled !== 'boolean') {
                throw new TypeError('Choose an existing target and a boolean pin state.');
            }

            chain.enabled = enabled;
        });
    }

    // endregion

    // region --- Selection and Manipulation
    function attachGizmo(): void {
        if (gizmo.dragging) return;

        gizmo.detach();
        gizmo.camera = camera.active;

        if (!model) return;

        if (tool === 'move') {
            gizmo.setMode('translate');
            gizmo.setSpace('world');
            gizmo.attach(model.container);

            return;
        }

        if (!selected) return;

        if (tool === 'rotate') {
            gizmo.setMode('rotate');
            gizmo.setSpace('local');
            gizmo.attach(model.joints.get(selected)!.bone);

            return;
        }

        const chain = selectedChain();

        if (chain) {
            targetHandle.position.copy(tool === 'pole' ? chain.pole : chain.target);
            gizmo.setMode('translate');
            gizmo.setSpace('world');
            gizmo.attach(targetHandle);
        }
    }

    function selectBone(id: string | null): void {
        guard(function () {
            if (gizmo.dragging) return;

            if (id !== null) requireBone(id);

            selected = id;
            attachGizmo();
            invalidate();
        });
    }

    function setTool(value: Tool): void {
        guard(function () {
            if (gizmo.dragging) return;

            if (!['rotate', 'target', 'pole', 'move'].includes(value)) {
                throw new TypeError('Choose a supported manipulation tool.');
            }

            tool = value;
            attachGizmo();
            invalidate();
        });
    }

    function gizmoStart(): void {
        camera.orbit.enabled = false;
        pointerUsedGizmo = true;
        beginEdit();
    }

    function gizmoChanged(): void {
        if (!model || !editing) return;

        if (tool === 'rotate' && selected) {
            releaseJointTargets(selected);
            constrainJoint(model, selected);
        }

        const chain = selectedChain();

        if (chain && (tool === 'target' || tool === 'pole')) {
            (tool === 'pole' ? chain.pole : chain.target).copy(targetHandle.position);
            chain.enabled = true;
        }

        updateModel();
    }

    function gizmoEnd(): void {
        camera.orbit.enabled = true;
        endEdit();
        hostWindow.queueMicrotask(function () {
            if (!destroyed) attachGizmo();
        });
    }

    function pointerDown(event: PointerEvent): void {
        if (!event.isPrimary || event.button !== 0) return;

        canvas.focus({preventScroll: true});
        pointerStart = new Vector2(event.clientX, event.clientY);
        pointerUsedGizmo = Boolean(gizmo.axis);
    }

    function pointerUp(event: PointerEvent): void {
        if (!pointerStart || !model || pointerUsedGizmo || !event.isPrimary || event.button !== 0) {
            pointerStart = null;

            return;
        }

        const moved = pointerStart.distanceTo(new Vector2(event.clientX, event.clientY));
        pointerStart = null;

        if (moved > 4) return;

        const rect = canvas.getBoundingClientRect();
        raycaster.setFromCamera(new Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), camera.active);
        refreshHelpers();
        scene.updateMatrixWorld(true);
        const jointHits = skeletonVisible ? raycaster.intersectObjects([...markers.values()], false) : [];

        if (jointHits[0]) {
            selectBone(jointHits[0].object.userData.boneId);

            return;
        }

        for (const mesh of model.meshes) mesh.computeBoundingSphere();

        const hit = raycaster.intersectObjects(model.meshes, false)[0];

        if (!hit) return;

        let closest: string | null = null;
        let distance = Infinity;

        for (const [id, joint] of model.joints) {
            const candidate = joint.bone.getWorldPosition(new Vector3()).distanceToSquared(hit.point);

            if (candidate < distance) {
                distance = candidate;
                closest = id;
            }
        }

        selectBone(closest);
    }

    function pointerCancel(): void {
        pointerStart = null;

        if (editing) cancelEdit();

        gizmo.dragging = false;
        camera.orbit.enabled = true;
        attachGizmo();
    }

    // endregion

    // region --- Camera and Display
    function frame(selection = false): void {
        if (destroyed) return;

        if (selection && selected && model) {
            camera.frame(model.joints.get(selected)!.bone.getWorldPosition(new Vector3()), model.size * 0.15);
        } else {
            const box = bounds();
            camera.frame(box.getCenter(new Vector3()), Math.max(box.getSize(new Vector3()).length() / 2, 0.01));
        }

        attachGizmo();
    }

    function setProjection(projection: Projection): void {
        guard(function () {
            if (projection !== 'perspective' && projection !== 'orthographic') {
                throw new TypeError('Choose perspective or orthographic.');
            }

            camera.setProjection(projection);
            attachGizmo();
        });
    }

    function setView(view: View): void {
        guard(function () {
            if (!['front', 'back', 'left', 'right', 'top', 'bottom', 'three-quarter'].includes(view)) {
                throw new TypeError('Choose a supported camera view.');
            }

            camera.setView(view);
        });
    }

    function setCamera(value: CameraState): void {
        guard(function () {
            camera.setState(parseCamera(value)); attachGizmo();
        });
    }

    function setFov(degrees: number): void {
        guard(function () {
            camera.setFov(finite(degrees, 'Field of view', 10, 100));
        });
    }

    function showSkeleton(visible: boolean): void {
        if (destroyed) return;

        skeletonVisible = visible;
        invalidate();
    }

    function showGrid(visible: boolean): void {
        if (destroyed) return;

        grid.visible = visible;
        invalidate();
    }

    // endregion

    // region --- Export
    async function exportGLB(): Promise<ArrayBuffer | null> {
        if (destroyed || !model || loading) return null;

        exportsInFlight++;

        try {
            const result = await writeGLB(model.container);

            return destroyed ? null : result;
        } catch (error) {
            if (!destroyed) fail('export-failed', error);

            return null;
        } finally {
            exportsInFlight--;

            if (exportsInFlight === 0) {
                for (const retired of retiredModels) disposeObject(retired);

                retiredModels.clear();
            }
        }
    }

    async function capture(): Promise<Blob | null> {
        if (destroyed || contextLost) return null;

        const visibility = [helpers.visible, skeletonLines.visible, gizmoHelper.visible, targetMarker.visible, poleMarker.visible];

        try {
            for (const object of [helpers, skeletonLines, gizmoHelper, targetMarker, poleMarker]) object.visible = false;

            renderer.render(scene, camera.active);

            return await new Promise<Blob | null>(function (resolve) {
                canvas.toBlob(resolve, 'image/png');
            });
        } catch (error) {
            fail('capture-failed', error);

            return null;
        } finally {
            if (!destroyed) {
                [helpers, skeletonLines, gizmoHelper, targetMarker, poleMarker].forEach(function (object, index) {
                    object.visible = visibility[index];
                });
                invalidate();
            }
        }
    }

    // endregion

    // region --- Event Listeners
    function keyDown(event: KeyboardEvent): void {
        if (event.target !== canvas) return;

        if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase())) {
            event.preventDefault();

            if (event.key.toLowerCase() === 'y' || event.shiftKey) redo();
            else undo();
        }

        if (event.key.toLowerCase() === 'f') {
            frame(Boolean(selected));
        }

        if (event.key.toLowerCase() === 'r') setTool('rotate');

        if (event.key.toLowerCase() === 'g') setTool('move');

        if (event.key === 'Escape') pointerCancel();
    }

    function visibilityChanged(): void {
        if (document.hidden) pointerCancel();
        else invalidate();
    }

    function lostContext(event: Event): void {
        event.preventDefault();
        contextLost = true;
        pointerCancel();
        reportError('context-lost', 'The graphics context was lost. Waiting for the browser to restore it.');
        notify();
    }

    function restoredContext(): void {
        contextLost = false;
        resize();
    }

    // endregion

    // region --- Init
    function init(): void {
        element.append(canvas);
        scene.add(new HemisphereLight('#dfeaf5', '#4a4237', 2.4));
        const key = new DirectionalLight('#fff2df', 3);
        key.position.set(4, 7, 5);
        const fill = new DirectionalLight('#a9c6ff', 1.8);
        fill.position.set(-4, 3, -4);
        skeletonLines.renderOrder = 99;
        targetMarker.renderOrder = 101;
        poleMarker.renderOrder = 101;
        scene.add(key, fill, grid, helpers, skeletonLines, targetHandle, targetMarker, poleMarker, gizmoHelper);
        canvas.addEventListener('pointerdown', pointerDown, true);
        canvas.addEventListener('pointerup', pointerUp);
        canvas.addEventListener('pointercancel', pointerCancel);
        canvas.addEventListener('keydown', keyDown);
        canvas.addEventListener('webglcontextlost', lostContext);
        canvas.addEventListener('webglcontextrestored', restoredContext);
        document.addEventListener('visibilitychange', visibilityChanged);
        hostWindow.addEventListener('blur', pointerCancel);
        gizmo.addEventListener('mouseDown', gizmoStart);
        gizmo.addEventListener('objectChange', gizmoChanged);
        gizmo.addEventListener('mouseUp', gizmoEnd);
        gizmo.addEventListener('change', invalidate);
        observer.observe(element);
        resize();
    }

    // endregion

    // region --- Destroy
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;
        loadRevision++;

        if (pendingFrame !== null) {
            hostWindow.cancelAnimationFrame(pendingFrame);
        }

        observer.disconnect();
        canvas.removeEventListener('pointerdown', pointerDown, true);
        canvas.removeEventListener('pointerup', pointerUp);
        canvas.removeEventListener('pointercancel', pointerCancel);
        canvas.removeEventListener('keydown', keyDown);
        canvas.removeEventListener('webglcontextlost', lostContext);
        canvas.removeEventListener('webglcontextrestored', restoredContext);
        document.removeEventListener('visibilitychange', visibilityChanged);
        hostWindow.removeEventListener('blur', pointerCancel);
        gizmo.removeEventListener('mouseDown', gizmoStart);
        gizmo.removeEventListener('objectChange', gizmoChanged);
        gizmo.removeEventListener('mouseUp', gizmoEnd);
        gizmo.removeEventListener('change', invalidate);
        clearModel();
        gizmo.dispose();
        camera.destroy();
        markerGeometry.dispose();
        markerMaterial.dispose();
        selectedMaterial.dispose();
        targetMaterial.dispose();
        poleMarker.material.dispose();
        skeletonGeometry.dispose();
        skeletonLines.material.dispose();
        grid.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
        listeners.clear();
    }

    // endregion

    init();

    return {getState: getState, subscribe: subscribe, loadGLB: loadGLB, loadModel: loadModel, clear: clear,
        selectBone: selectBone, setTool: setTool, setRotation: setRotation, setRootPosition: setRootPosition, setMorph: setMorph,
        setLimit: setLimit, addChain: addChain, removeChain: removeChain, setTarget: setTarget, enableTarget: enableTarget,
        getPose: getPose, applyPose: applyPose, getRig: getRig, applyRig: applyRig, getDocument: getDocument, applyDocument: applyDocument,
        resetPose: resetPose, resetBone: resetBone, beginEdit: beginEdit, endEdit: endEdit, cancelEdit: cancelEdit, undo: undo, redo: redo,
        setProjection: setProjection, setView: setView, setCamera: setCamera, setFov: setFov, frame: frame, showSkeleton: showSkeleton,
        showGrid: showGrid, exportGLB: exportGLB, capture: capture, destroy: destroy};
}
