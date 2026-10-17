export interface DroppablePoint {
    x: number
    y: number
}

export interface DroppableState<TPayload = unknown, TTarget = unknown> {
    dragging: boolean
    payload: TPayload | null
    point: DroppablePoint | null
    origin: DroppablePoint | null
    activeTarget: TTarget | null
    canDropHere: boolean
}

export interface DroppableError {
    id: string
    message: string
    metadata: unknown
}

export interface DroppableConfig<TPayload = unknown, TTarget = unknown> {
    getPayload?: (event: PointerEvent) => TPayload | null | undefined
    canDrop?: (payload: TPayload, target: TTarget) => boolean
    dragThreshold?: number
    onDrop?: (payload: TPayload, target: TTarget) => void
    onChange?: (state: DroppableState<TPayload, TTarget>) => void
    onError?: (error: DroppableError) => void
}

export interface DroppableReactiveConfig<TPayload = unknown, TTarget = unknown> extends Required<Omit<DroppableConfig<TPayload, TTarget>, 'onDrop' | 'onChange' | 'onError'>> {
    onDrop: DroppableConfig<TPayload, TTarget>['onDrop']
    onChange: DroppableConfig<TPayload, TTarget>['onChange']
    onError: DroppableConfig<TPayload, TTarget>['onError']
}

export interface DroppableOptions<TPayload = unknown, TTarget = unknown> {
    element: HTMLElement
    config: DroppableConfig<TPayload, TTarget>
}

export interface DroppableEngine<TPayload = unknown, TTarget = unknown> {
    readonly config: DroppableReactiveConfig<TPayload, TTarget>
    getState(): DroppableState<TPayload, TTarget>
    subscribe(listener: (state: DroppableState<TPayload, TTarget>) => void): () => void
    registerTarget(element: HTMLElement, data: TTarget): () => void
    destroy(): void
}
