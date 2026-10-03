export function createDialog<
    T = any,
    S extends Record<string, unknown> = Record<string, never>,
>(initialState = {} as S) {
    const state = $state({
        isOpen: false,
        target: null as T | null,
        ...initialState,
    });

    return {
        get state() {
            return state as { isOpen: boolean; target: T | null } & S;
        },

        get isOpen() {
            return state.isOpen;
        },
        set isOpen(value: boolean) {
            state.isOpen = value;
        },

        get target() {
            return state.target;
        },
        set target(value: T | null) {
            state.target = value;
        },

        reset() {
            Object.assign(state, { target: null, ...initialState });
        },

        open(target?: T, additionalData?: Partial<S>) {
            this.reset();

            if (target) {
                state.target = target;
            }

            if (additionalData) {
                Object.assign(state, additionalData);
            }

            state.isOpen = true;
        },

        close() {
            this.reset();
            state.isOpen = false;
        },
    };
}
