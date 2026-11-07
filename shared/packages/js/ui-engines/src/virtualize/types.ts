export type VirtualizerStrategy = "css" | "virtual" | "auto";

export type VirtualizerItem = {
    key: string | number;
    index: number;
    start: number | null;
    size: number | null;
    style: Record<string, string | number>;
};

export type VirtualizerState = {
    strategy: "css" | "virtual";
    items: VirtualizerItem[];
    totalSize: number | null;
    containerStyle: Record<string, string | number>;
    columns: number;
    cellWidth: number;
    cellHeight: number;
    count: number;
    range?: {
        startIndex: number;
        endIndex: number;
    };
};

export type VirtualizerConfig = {
    count?: number;
    getItemKey?: (index: number) => string | number;
    strategy?: VirtualizerStrategy;
    threshold?: number;
    scrollElement?: HTMLElement;
    overscan?: number;
    onChange?: (state: VirtualizerState) => void;
    onError?: (error: VirtualizerError) => void;
};

export type VirtualizerError = {
    id: string;
    message: string;
    metadata: unknown;
};

export type VirtualizerReactiveConfig = Required<Omit<VirtualizerConfig, 'onChange' | 'onError'>> & {
    onChange: VirtualizerConfig['onChange'];
    onError: VirtualizerConfig['onError'];
};

export type VirtualizerEngine = {
    readonly config: VirtualizerReactiveConfig;
    getState: () => VirtualizerState;
    subscribe: (listener: (state: VirtualizerState) => void) => () => void;
    scrollToIndex: (index: number) => void;
    scrollToOffset: (offset: number) => void;
    getItemRect: (index: number) => VirtualizerItemRect;
    getIndicesInRect: (rect: VirtualizerRect) => number[];
    destroy: () => void;
};

export type VirtualizerOptions = {
    element: HTMLElement;
    config: VirtualizerConfig;
};

export type VirtualizerItemRect = {top: number; left: number; width: number; height: number};

export type VirtualizerRect = {x: number; y: number; width: number; height: number};

