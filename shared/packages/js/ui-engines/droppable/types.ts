export interface DroppablePoint {
    x: number
    y: number
}

export interface DroppableState<TPayload = unknown, TTarget = unknown> {
    config: DroppableConfigSnapshot<TPayload, TTarget>;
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

export interface DroppableConfigInputFields<TPayload = unknown, TTarget = unknown> {
    getPayload?: (event: PointerEvent) => TPayload | null | undefined
    canDrop?: (payload: TPayload, target: TTarget) => boolean
    dragThreshold?: number
    suppressClick?: boolean
    autoScroll?: boolean
    onDrop?: (payload: TPayload, target: TTarget) => void
    onChange?: (state: DroppableState<TPayload, TTarget>) => void
    onError?: (error: DroppableError) => void
}

export interface DroppableConfigFields<TPayload = unknown, TTarget = unknown> extends Required<Omit<DroppableConfigInputFields<TPayload, TTarget>, 'onDrop' | 'onChange' | 'onError'>> {
    onDrop: DroppableConfigInputFields<TPayload, TTarget>['onDrop']
    onChange: DroppableConfigInputFields<TPayload, TTarget>['onChange']
    onError: DroppableConfigInputFields<TPayload, TTarget>['onError']
}

export interface DroppableOptions<TPayload = unknown, TTarget = unknown> {
    element: HTMLElement
    config: DroppableConfig<TPayload, TTarget>
}

export interface DroppableTargetBinding<TTarget> {
    selector: string;
    getData: (element: HTMLElement) => TTarget | undefined;
    attributes?: readonly string[];
    activeAttribute?: string;
}

export interface DroppableEngine<TPayload = unknown, TTarget = unknown> {
    readonly config: DroppableReactiveConfig<TPayload, TTarget>
    getState(): DroppableState<TPayload, TTarget>
    subscribe(listener: (state: DroppableState<TPayload, TTarget>) => void): () => void
    registerTarget(element: HTMLElement, data: TTarget): () => void
    bindTargets(binding: DroppableTargetBinding<TTarget>): () => void
    destroy(): void
}

export type DroppableConfig<TPayload = unknown, TTarget = unknown> = {
    getPayload?: DroppableConfigInputFields<TPayload, TTarget>['getPayload'];
    canDrop?: DroppableConfigInputFields<TPayload, TTarget>['canDrop'];
    drag?: {
        threshold?: DroppableConfigInputFields<TPayload, TTarget>['dragThreshold'];
        suppressClick?: DroppableConfigInputFields<TPayload, TTarget>['suppressClick'];
        autoScroll?: DroppableConfigInputFields<TPayload, TTarget>['autoScroll'];
    };
    events?: {
        onDrop?: DroppableConfigInputFields<TPayload, TTarget>['onDrop'];
        onChange?: DroppableConfigInputFields<TPayload, TTarget>['onChange'];
        onError?: DroppableConfigInputFields<TPayload, TTarget>['onError'];
    };
};

export interface DroppableReactiveConfigDrag<TPayload = unknown, TTarget = unknown> {
    threshold: DroppableConfigFields<TPayload, TTarget>['dragThreshold'];
    suppressClick: DroppableConfigFields<TPayload, TTarget>['suppressClick'];
    autoScroll: DroppableConfigFields<TPayload, TTarget>['autoScroll'];
}

export interface DroppableReactiveConfigEvents<TPayload = unknown, TTarget = unknown> {
    onDrop?: DroppableConfigFields<TPayload, TTarget>['onDrop'];
    onChange?: DroppableConfigFields<TPayload, TTarget>['onChange'];
    onError?: DroppableConfigFields<TPayload, TTarget>['onError'];
}

export interface DroppableReactiveConfig<TPayload = unknown, TTarget = unknown> {
    getPayload: DroppableConfigFields<TPayload, TTarget>['getPayload'];
    canDrop: DroppableConfigFields<TPayload, TTarget>['canDrop'];
    get drag(): DroppableReactiveConfigDrag<TPayload, TTarget>;
    set drag(value: {
        threshold?: DroppableConfigInputFields<TPayload, TTarget>['dragThreshold'];
        suppressClick?: DroppableConfigInputFields<TPayload, TTarget>['suppressClick'];
        autoScroll?: DroppableConfigInputFields<TPayload, TTarget>['autoScroll'];
    });
    get events(): DroppableReactiveConfigEvents<TPayload, TTarget>;
    set events(value: {
        onDrop?: DroppableConfigInputFields<TPayload, TTarget>['onDrop'];
        onChange?: DroppableConfigInputFields<TPayload, TTarget>['onChange'];
        onError?: DroppableConfigInputFields<TPayload, TTarget>['onError'];
    });
}

export type DroppableConfigSnapshot<TPayload = unknown, TTarget = unknown> = Readonly<Omit<DroppableReactiveConfig<TPayload, TTarget>, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
