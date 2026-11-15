export type DraggableAxis = "both" | "x" | "y"

export type DraggableBounds =
    | "none"
    | "parent"
    | "viewport"
    | HTMLElement
    | {top: number; left: number; right: number; bottom: number}

export type DraggableResizeSide = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w"

export interface DraggableState {
    config: DraggableConfigSnapshot;
    x: number
    y: number
    dragging: boolean
    axis: DraggableAxis
    disabled: boolean
    canDrag: boolean
    boundsMode: "none" | "parent" | "viewport" | "custom"
    resizable: boolean
    resizing: boolean
    resizeSide: DraggableResizeSide | null
    width: number
    height: number
    canResize: boolean
    cursor: string
    transform: string
}

export interface DraggableError {
    id: string
    message: string
    metadata: unknown
}

export interface DraggableConfigInputFields {
    position?: DraggablePosition
    size?: DraggableSize
    handle?: string | HTMLElement | null
    axis?: DraggableAxis
    bounds?: DraggableBounds
    threshold?: number
    disabled?: boolean
    resizeEnabled?: boolean
    resizeHandles?: DraggableResizeSide[]
    minWidth?: number
    minHeight?: number
    maxWidth?: number
    maxHeight?: number
    aspectRatio?: "auto" | number | null
    resizeEdgeSize?: number
    onChange?: (state: DraggableState) => void
    onError?: (error: DraggableError) => void
}

export interface DraggablePosition {
    x: number
    y: number
}

export interface DraggableSize {
    width: number
    height: number
}

export interface DraggableConfigFields extends Required<Omit<DraggableConfigInputFields, 'onChange' | 'onError'>> {
    onChange: DraggableConfigInputFields['onChange']
    onError: DraggableConfigInputFields['onError']
}

export interface DraggableOptions {
    element: HTMLElement
    config: DraggableConfig
}

export interface DraggableEngine {
    readonly config: DraggableReactiveConfig
    getState(): DraggableState
    subscribe(listener: (state: DraggableState) => void): () => void
    reset(): void
    destroy(): void
}

export type DraggableConfig = {
    position?: Partial<DraggablePosition>;
    size?: Partial<DraggableSize>;
    drag?: {
        handle?: DraggableConfigInputFields['handle'];
        axis?: DraggableConfigInputFields['axis'];
        bounds?: DraggableBounds | Partial<{
            top: number;
            left: number;
            right: number;
            bottom: number;
        }>;
        threshold?: DraggableConfigInputFields['threshold'];
    };
    enabled?: DraggableConfigInputFields['disabled'];
    resize?: {
        enabled?: DraggableConfigInputFields['resizeEnabled'];
        handles?: DraggableConfigInputFields['resizeHandles'];
        limits?: {
            minWidth?: DraggableConfigInputFields['minWidth'];
            minHeight?: DraggableConfigInputFields['minHeight'];
            maxWidth?: DraggableConfigInputFields['maxWidth'];
            maxHeight?: DraggableConfigInputFields['maxHeight'];
        };
        aspectRatio?: DraggableConfigInputFields['aspectRatio'];
        edgeSize?: DraggableConfigInputFields['resizeEdgeSize'];
    };
    events?: {
        onChange?: DraggableConfigInputFields['onChange'];
        onError?: DraggableConfigInputFields['onError'];
    };
};

export interface DraggableReactiveConfigDrag {
    handle: DraggableConfigFields['handle'];
    axis: DraggableConfigFields['axis'];
    get bounds(): DraggableConfigFields['bounds'];
    set bounds(value: DraggableBounds | Partial<{
        top: number;
        left: number;
        right: number;
        bottom: number;
    }>);
    threshold: DraggableConfigFields['threshold'];
}

export interface DraggableReactiveConfigResizeLimits {
    minWidth: DraggableConfigFields['minWidth'];
    minHeight: DraggableConfigFields['minHeight'];
    maxWidth: DraggableConfigFields['maxWidth'];
    maxHeight: DraggableConfigFields['maxHeight'];
}

export interface DraggableReactiveConfigResize {
    enabled: DraggableConfigFields['resizeEnabled'];
    handles: DraggableConfigFields['resizeHandles'];
    get limits(): DraggableReactiveConfigResizeLimits;
    set limits(value: {
        minWidth?: DraggableConfigInputFields['minWidth'];
        minHeight?: DraggableConfigInputFields['minHeight'];
        maxWidth?: DraggableConfigInputFields['maxWidth'];
        maxHeight?: DraggableConfigInputFields['maxHeight'];
    });
    aspectRatio: DraggableConfigFields['aspectRatio'];
    edgeSize: DraggableConfigFields['resizeEdgeSize'];
}

export interface DraggableReactiveConfigEvents {
    onChange?: DraggableConfigFields['onChange'];
    onError?: DraggableConfigFields['onError'];
}

export interface DraggableReactiveConfig {
    get position(): DraggableConfigFields['position'];
    set position(value: Partial<DraggablePosition>);
    get size(): DraggableConfigFields['size'];
    set size(value: Partial<DraggableSize>);
    get drag(): DraggableReactiveConfigDrag;
    set drag(value: {
        handle?: DraggableConfigInputFields['handle'];
        axis?: DraggableConfigInputFields['axis'];
        bounds?: DraggableBounds | Partial<{
            top: number;
            left: number;
            right: number;
            bottom: number;
        }>;
        threshold?: DraggableConfigInputFields['threshold'];
    });
    enabled: DraggableConfigFields['disabled'];
    get resize(): DraggableReactiveConfigResize;
    set resize(value: {
        enabled?: DraggableConfigInputFields['resizeEnabled'];
        handles?: DraggableConfigInputFields['resizeHandles'];
        limits?: {
            minWidth?: DraggableConfigInputFields['minWidth'];
            minHeight?: DraggableConfigInputFields['minHeight'];
            maxWidth?: DraggableConfigInputFields['maxWidth'];
            maxHeight?: DraggableConfigInputFields['maxHeight'];
        };
        aspectRatio?: DraggableConfigInputFields['aspectRatio'];
        edgeSize?: DraggableConfigInputFields['resizeEdgeSize'];
    });
    get events(): DraggableReactiveConfigEvents;
    set events(value: {
        onChange?: DraggableConfigInputFields['onChange'];
        onError?: DraggableConfigInputFields['onError'];
    });
}

export type DraggableConfigSnapshot = Readonly<Omit<DraggableReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
