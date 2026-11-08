export type VirtualizerStrategy = "css" | "virtual" | "auto";

export type VirtualizerItem = {
    key: string | number;
    index: number;
    start: number | null;
    size: number | null;
    style: Record<string, string | number>;
};

export type VirtualizerState = {
    config: VirtualizerConfigSnapshot;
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

export type VirtualizerConfigInputFields = {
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

export type VirtualizerConfigFields = Required<Omit<VirtualizerConfigInputFields, 'onChange' | 'onError'>> & {
    onChange: VirtualizerConfigInputFields['onChange'];
    onError: VirtualizerConfigInputFields['onError'];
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

export type VirtualizerConfig = {
    items?: {
        count?: VirtualizerConfigInputFields['count'];
        getItemKey?: VirtualizerConfigInputFields['getItemKey'];
    };
    layout?: {
        strategy?: VirtualizerConfigInputFields['strategy'];
        threshold?: VirtualizerConfigInputFields['threshold'];
    };
    viewport?: {
        scrollElement?: VirtualizerConfigInputFields['scrollElement'];
        overscan?: VirtualizerConfigInputFields['overscan'];
    };
    events?: {
        onChange?: VirtualizerConfigInputFields['onChange'];
        onError?: VirtualizerConfigInputFields['onError'];
    };
};

export interface VirtualizerReactiveConfigItems {
    count: VirtualizerConfigFields['count'];
    getItemKey: VirtualizerConfigFields['getItemKey'];
}

export interface VirtualizerReactiveConfigLayout {
    strategy: VirtualizerConfigFields['strategy'];
    threshold: VirtualizerConfigFields['threshold'];
}

export interface VirtualizerReactiveConfigViewport {
    scrollElement: VirtualizerConfigFields['scrollElement'];
    overscan: VirtualizerConfigFields['overscan'];
}

export interface VirtualizerReactiveConfigEvents {
    onChange?: VirtualizerConfigFields['onChange'];
    onError?: VirtualizerConfigFields['onError'];
}

export interface VirtualizerReactiveConfig {
    get items(): VirtualizerReactiveConfigItems;
    set items(value: {
        count?: VirtualizerConfigInputFields['count'];
        getItemKey?: VirtualizerConfigInputFields['getItemKey'];
    });
    get layout(): VirtualizerReactiveConfigLayout;
    set layout(value: {
        strategy?: VirtualizerConfigInputFields['strategy'];
        threshold?: VirtualizerConfigInputFields['threshold'];
    });
    get viewport(): VirtualizerReactiveConfigViewport;
    set viewport(value: {
        scrollElement?: VirtualizerConfigInputFields['scrollElement'];
        overscan?: VirtualizerConfigInputFields['overscan'];
    });
    get events(): VirtualizerReactiveConfigEvents;
    set events(value: {
        onChange?: VirtualizerConfigInputFields['onChange'];
        onError?: VirtualizerConfigInputFields['onError'];
    });
}

export type VirtualizerConfigSnapshot = Readonly<Omit<VirtualizerReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
