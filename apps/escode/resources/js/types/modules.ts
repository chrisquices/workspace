export type ModuleName =
    | 'code'
    | 'terminal'
    | 'review'
    | 'generation'
    | 'skills'
    | 'secrets'
    | 'settings';

export interface ModuleViewState {
    activeModule: ModuleName | null;
    urls: Partial<Record<ModuleName, string>>;
    loading: boolean;
    error: string | null;
}

export interface ModuleViewsBridge {
    module: ModuleName | null;
    attach(
        top: number,
        initialUrl: string,
        preloadModules: ModuleName[],
    ): Promise<ModuleViewState>;
    open(module: ModuleName, url?: string): Promise<ModuleViewState>;
    navigate(url: string): Promise<void>;
    onState(listener: (state: ModuleViewState) => void): () => void;
    onNavigate(listener: (url: string) => void): () => void;
}

declare global {
    interface Window {
        escodeModules?: ModuleViewsBridge;
    }
}
