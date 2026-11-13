export type VirtualizerStrategy = "css" | "virtual" | "auto";

export type VirtualizerKeyItem<T> = [T] extends [never] ? number : T;

export type VirtualizerItem<T = never> = {
    key: string | number;
    index: number;
    start: number | null;
    size: number | null;
    style: Record<string, string | number>;
} & ([T] extends [never] ? {} : {item: T});

export type VirtualizerState<T = never> = {
    config: VirtualizerConfigSnapshot<T>;
    strategy: "css" | "virtual";
    items: VirtualizerItem<T>[];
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

export type VirtualizerConfigInputFields<T = never> = {
    data?: readonly T[];
    count?: number;
    getItemKey?: (item: VirtualizerKeyItem<T>, index: number) => string | number;
    strategy?: VirtualizerStrategy;
    threshold?: number;
    scrollElement?: HTMLElement;
    overscan?: number;
    onChange?: (state: VirtualizerState<T>) => void;
    onError?: (error: VirtualizerError) => void;
};

export type VirtualizerError = {
    id: string;
    message: string;
    metadata: unknown;
};

export type VirtualizerConfigFields<T = never> = Required<Omit<VirtualizerConfigInputFields<T>, 'data' | 'onChange' | 'onError'>> & {
    data: readonly T[] | undefined;
    onChange: VirtualizerConfigInputFields<T>['onChange'];
    onError: VirtualizerConfigInputFields<T>['onError'];
};

export type VirtualizerEngine<T = never> = {
    readonly config: VirtualizerReactiveConfig<T>;
    getState: () => VirtualizerState<T>;
    subscribe: (listener: (state: VirtualizerState<T>) => void) => () => void;
    scrollToIndex: (index: number) => void;
    scrollToOffset: (offset: number) => void;
    getItemRect: (index: number) => VirtualizerItemRect;
    getIndicesInRect: (rect: VirtualizerRect) => number[];
    destroy: () => void;
};

export type VirtualizerOptions<T = never> = {
    element: HTMLElement;
    config: VirtualizerConfig<T>;
};

export type VirtualizerItemRect = {top: number; left: number; width: number; height: number};

export type VirtualizerRect = {x: number; y: number; width: number; height: number};

export type VirtualizerConfig<T = never> = {
    items?: {
        data?: VirtualizerConfigInputFields<T>['data'];
        count?: VirtualizerConfigInputFields<T>['count'];
        getItemKey?: VirtualizerConfigInputFields<T>['getItemKey'];
    };
    layout?: {
        strategy?: VirtualizerConfigInputFields<T>['strategy'];
        threshold?: VirtualizerConfigInputFields<T>['threshold'];
    };
    viewport?: {
        scrollElement?: VirtualizerConfigInputFields<T>['scrollElement'];
        overscan?: VirtualizerConfigInputFields<T>['overscan'];
    };
    events?: {
        onChange?: VirtualizerConfigInputFields<T>['onChange'];
        onError?: VirtualizerConfigInputFields<T>['onError'];
    };
};

export interface VirtualizerReactiveConfigItems<T = never> {
    data: readonly T[] | undefined;
    count: VirtualizerConfigFields<T>['count'];
    getItemKey: VirtualizerConfigFields<T>['getItemKey'];
}

export interface VirtualizerReactiveConfigLayout {
    strategy: VirtualizerConfigFields['strategy'];
    threshold: VirtualizerConfigFields['threshold'];
}

export interface VirtualizerReactiveConfigViewport {
    scrollElement: VirtualizerConfigFields['scrollElement'];
    overscan: VirtualizerConfigFields['overscan'];
}

export interface VirtualizerReactiveConfigEvents<T = never> {
    onChange?: VirtualizerConfigFields<T>['onChange'];
    onError?: VirtualizerConfigFields<T>['onError'];
}

export interface VirtualizerReactiveConfig<T = never> {
    get items(): VirtualizerReactiveConfigItems<T>;
    set items(value: {
        data?: VirtualizerConfigInputFields<T>['data'];
        count?: VirtualizerConfigInputFields<T>['count'];
        getItemKey?: VirtualizerConfigInputFields<T>['getItemKey'];
    });
    get layout(): VirtualizerReactiveConfigLayout;
    set layout(value: {
        strategy?: VirtualizerConfigInputFields<T>['strategy'];
        threshold?: VirtualizerConfigInputFields<T>['threshold'];
    });
    get viewport(): VirtualizerReactiveConfigViewport;
    set viewport(value: {
        scrollElement?: VirtualizerConfigInputFields<T>['scrollElement'];
        overscan?: VirtualizerConfigInputFields<T>['overscan'];
    });
    get events(): VirtualizerReactiveConfigEvents<T>;
    set events(value: {
        onChange?: VirtualizerConfigInputFields<T>['onChange'];
        onError?: VirtualizerConfigInputFields<T>['onError'];
    });
}

export type VirtualizerConfigSnapshot<T = never> = Readonly<Omit<VirtualizerReactiveConfig<T>, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
