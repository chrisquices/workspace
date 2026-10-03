class LoadingStore {
    isLoading = $state(false);
    text = $state('Loading');
    private locked = false;

    startLoading(text?: string) {
        if (text) {
            this.text = text;
        }

        if (!this.isLoading) {
            this.locked = false;
        }

        this.isLoading = true;
    }

    hold() {
        this.locked = true;
    }

    finishLoading(delay = 0, onDone?: () => void) {
        if (delay > 0) {
            this.locked = true;
            setTimeout(() => {
                this.isLoading = false;
                this.text = 'Loading';
                this.locked = false;
                onDone?.();
            }, delay);
        } else {
            if (this.locked) {
                return;
            }

            this.isLoading = false;
            this.text = 'Loading';
            onDone?.();
        }
    }
}

export const loading = new LoadingStore();
