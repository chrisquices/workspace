import type {Bone, Group, Object3D, Quaternion, SkinnedMesh, Vector3} from 'three';

export type Vector = [number, number, number];

export type Rotation = [number, number, number, number];

export type Axis = 'x' | 'y' | 'z';

export type Tool = 'rotate' | 'target' | 'pole' | 'move';

export type View = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'three-quarter';

export type Projection = 'perspective' | 'orthographic';

export interface Transform {
    position: Vector;
    rotation: Rotation;
    scale: Vector;
}

export interface JointLimit {
    min: Vector;
    max: Vector;
}

/** Limits and corrective angles use local XYZ degrees relative to the rest rotation. */
export interface ChainDefinition {
    id: string;
    label: string;
    root: string;
    middle: string;
    end: string;
    pole: Vector;

    /** Positive flexion axis in the root bone's local frame, for limbs with an authored hinge. */
    hingeAxis?: Vector;
}

export interface Corrective {
    id: string;
    bone: string;
    axis: Axis;
    from: number;
    to: number;
    morph: string;
}

export interface RigDefinition {
    format: 'poser-rig/1';
    model: string;
    limits: Record<string, JointLimit>;
    chains: ChainDefinition[];
    correctives: Corrective[];
}

export interface TargetPose {
    id: string;

    /** Target and pole positions are in scene coordinates, so pins survive root movement. */
    position: Vector;
    pole: Vector;
    enabled: boolean;
}

export interface Pose {
    format: 'poser-pose/1';
    model: string;
    root: Transform;
    bones: {id: string; rotation: Rotation}[];
    morphs: {id: string; value: number}[];
    targets: TargetPose[];
}

export interface CameraState {
    projection: Projection;
    position: Vector;
    target: Vector;
    fov: number;
    span: number;
}

export interface WorkspaceDocument {
    format: 'poser-scene/1';
    model: string;
    rig: RigDefinition;
    pose: Pose;
    camera: CameraState;
}

export interface BoneState {
    id: string;
    label: string;
    parent: string | null;
    depth: number;
    rotation: Vector;
    limit: JointLimit | null;
}

export interface MorphState {
    id: string;
    label: string;
    value: number;
    driven: boolean;
}

export interface ChainState extends TargetPose {
    label: string;
    end: string;
    error: number;
}

export interface PoserState {
    status: 'empty' | 'ready' | 'loading' | 'context-lost' | 'destroyed';
    model: {id: string; label: string; meshes: number; vertices: number} | null;
    selected: string | null;
    tool: Tool;
    bones: BoneState[];
    morphs: MorphState[];
    chains: ChainState[];
    root: Vector;
    camera: CameraState;
    skeleton: boolean;
    grid: boolean;
    canUndo: boolean;
    canRedo: boolean;
}

export interface PoserError {
    id: string;
    message: string;
    metadata: unknown;
}

export interface PoserConfig {
    background?: string;
    pixelRatio?: number;
    historyLimit?: number;
    onChange?: (state: PoserState) => void;
    onError?: (error: PoserError) => void;
}

export interface ModelSource {
    id: string;
    label: string;

    /** Ownership transfers to the engine on successful load; do not reuse the object elsewhere. */
    root: Object3D;
    rig?: RigDefinition;
}

export interface PoserEngine {
    getState(): PoserState;
    subscribe(listener: (state: PoserState) => void): () => void;
    loadGLB(file: File): Promise<boolean>;
    loadModel(source: ModelSource): boolean;
    clear(): void;
    selectBone(id: string | null): void;
    setTool(tool: Tool): void;
    setRotation(id: string, rotation: Vector): boolean;
    setRootPosition(position: Vector): boolean;
    setMorph(id: string, value: number): boolean;
    setLimit(id: string, limit: JointLimit | null): boolean;
    addChain(end: string): boolean;
    removeChain(id: string): boolean;
    setTarget(id: string, position: Vector, pole?: Vector): boolean;
    enableTarget(id: string, enabled: boolean): boolean;
    getPose(): Pose | null;
    applyPose(pose: unknown): boolean;
    getRig(): RigDefinition | null;
    applyRig(rig: unknown): boolean;
    getDocument(): WorkspaceDocument | null;
    applyDocument(document: unknown): boolean;
    resetPose(): void;
    resetBone(id: string): void;
    beginEdit(): void;
    endEdit(): void;
    cancelEdit(): void;
    undo(): void;
    redo(): void;
    setProjection(projection: Projection): void;
    setView(view: View): void;
    setCamera(camera: CameraState): void;
    setFov(degrees: number): void;
    frame(selection?: boolean): void;
    showSkeleton(visible: boolean): void;
    showGrid(visible: boolean): void;
    exportGLB(): Promise<ArrayBuffer | null>;
    capture(): Promise<Blob | null>;
    destroy(): void;
}

export interface Joint {
    id: string;
    bone: Bone;
    rest: Quaternion;
    parent: string | null;
    depth: number;
}

export interface MorphBinding {
    id: string;
    label: string;
    mesh: SkinnedMesh;
    index: number;
    rest: number;
}

export interface ChainRuntime {
    definition: ChainDefinition;
    target: Vector3;
    pole: Vector3;
    enabled: boolean;
    error: number;
}

export interface ModelRuntime {
    id: string;
    label: string;
    container: Group;
    source: Object3D;
    joints: Map<string, Joint>;
    meshes: SkinnedMesh[];
    morphs: Map<string, MorphBinding>;
    morphValues: Map<string, number>;
    rig: RigDefinition;
    chains: Map<string, ChainRuntime>;
    vertices: number;
    size: number;
}

export interface EditSnapshot {
    rig: RigDefinition;
    pose: Pose;
}
