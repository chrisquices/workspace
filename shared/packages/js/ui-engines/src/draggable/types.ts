export type DraggableAxis = "both" | "x" | "y"

export type DraggableBounds =
    | "none"
    | "parent"
    | "viewport"
    | HTMLElement
    | {top: number; left: number; right: number; bottom: number}

export type DraggableResizeSide = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w"

export interface DraggableState {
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

export interface DraggableConfig {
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

export interface DraggableReactiveConfig extends Required<Omit<DraggableConfig, 'onChange' | 'onError'>> {
    onChange: DraggableConfig['onChange']
    onError: DraggableConfig['onError']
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
