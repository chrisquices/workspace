import { reactive, ref } from 'vue';
import type { Ref } from 'vue';

export type TerminalWindow = {
    id: number;
    name: string;
};

export type TerminalRow = {
    id: number;
    windows: TerminalWindow[];
};

type WorkspaceState = {
    rows: Ref<TerminalRow[]>;
    focusedWindowId: Ref<number | null>;
    nextWindowId: number;
    nextRowId: number;
    initialized: boolean;
};

const state: WorkspaceState = import.meta.hot?.data.workspace ?? {
    rows: ref<TerminalRow[]>([]),
    focusedWindowId: ref<number | null>(null),
    nextWindowId: 1,
    nextRowId: 1,
    initialized: false,
};
const closingWindowId: Ref<number | null> =
    import.meta.hot?.data.closingWindowId ?? ref(null);

if (import.meta.hot) {
    import.meta.hot.dispose((data) => {
        data.workspace = state;
        data.closingWindowId = closingWindowId;
    });
}

export function useTerminalWorkspace(initialWindows = 1) {
    const maxWindows = 4;

    function createWindow(): TerminalWindow {
        const id = state.nextWindowId++;

        return { id, name: 'Terminal' };
    }

    function createRow(): TerminalRow {
        const row = reactive<TerminalRow>({
            id: state.nextRowId++,
            windows: [],
        });
        state.rows.value.push(row);

        return row;
    }

    if (
        !state.initialized ||
        !state.rows.value.some((row) => row.windows.length > 0)
    ) {
        state.focusedWindowId.value = null;

        for (
            let index = 0;
            index < Math.max(1, Math.min(initialWindows, maxWindows));
            index++
        ) {
            const row =
                state.rows.value.find((row) => row.windows.length < 2) ??
                createRow();
            row.windows.push(createWindow());
        }

        state.initialized = true;
    }

    return {
        rows: state.rows,
        focusedWindowId: state.focusedWindowId,
        closingWindowId,
        maxWindows,
        createWindow,
        createRow,
    };
}
