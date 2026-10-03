export type Editor = 'phpstorm' | 'vscode' | 'cursor';

export interface Settings {
    theme: string | null;
    editor: Editor | null;
}
