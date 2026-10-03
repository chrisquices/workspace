export type PreviewItem = {
    src: string;
    title: string;
    type: string;
    albumArtUrl?: string;
};

class PreviewState {
    private _items = $state<PreviewItem[]>([]);
    private _index = $state(0);
    isOpen = $state(false);

    get current(): PreviewItem | null {
        return this._items[this._index] ?? null;
    }

    get hasPreviousItem(): boolean {
        return this._index > 0;
    }

    get hasNextItem(): boolean {
        return this._index < this._items.length - 1;
    }

    open(items: PreviewItem[], selected: PreviewItem): void {
        const index = items.findIndex((i) => i.src === selected.src);
        this._items = items;
        this._index = index === -1 ? 0 : index;
        this.isOpen = true;
    }

    close(): void {
        this.isOpen = false;
    }

    next(): void {
        if (this.hasNextItem) {
            this._index++;
        }
    }

    previous(): void {
        if (this.hasPreviousItem) {
            this._index--;
        }
    }
}

export const preview = new PreviewState();
