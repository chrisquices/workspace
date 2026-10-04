import { computed, reactive } from "vue";

type TerminalWidget = { id: number; name: string; closing: boolean };
type WidgetState = {
  widgets: TerminalWidget[];
  nextId: number;
  sheetInitialized: boolean;
};

export const MAX_SHEET_TERMINALS = 4;

export function useTerminalWidgets(closeSession: (id: number) => Promise<void>) {
  const state: WidgetState =
    import.meta.hot?.data.terminalWidgets ??
    reactive<WidgetState>({
      widgets: [],
      nextId: -1,
      sheetInitialized: false,
    });

  const sheetWidgets = computed(function () {
    return state.widgets;
  });
  const canAddSheetTerminal = computed(function () {
    return sheetWidgets.value.length < MAX_SHEET_TERMINALS;
  });

  // Retire popover sessions retained by a development hot reload.
  if (import.meta.hot) {
    state.widgets = state.widgets.filter(function (widget: TerminalWidget & { surface?: string }) {
      if (widget.surface !== "popover") return true;

      void closeSession(widget.id).catch(function (error) {
        console.error("Unable to close retired terminal", error);
      });

      return false;
    });
    import.meta.hot.dispose(function (data) {
      data.terminalWidgets = state;
    });
  }

  function addSheetTerminal(): number | null {
    if (!canAddSheetTerminal.value) return null;

    state.sheetInitialized = true;

    // Widget IDs stay separate from the terminal workspace's positive IDs.
    const id = state.nextId--;
    state.widgets.push({ id, name: "Terminal", closing: false });

    return id;
  }

  function initializeSheet(): void {
    if (!state.sheetInitialized) addSheetTerminal();
  }

  async function close(id: number): Promise<void> {
    const widget = state.widgets.find(function (item) {
      return item.id === id;
    });

    if (!widget || widget.closing) return;

    widget.closing = true;

    try {
      await closeSession(id);
      state.widgets = state.widgets.filter(function (item) {
        return item.id !== id;
      });
    } finally {
      widget.closing = false;
    }
  }

  function rename(id: number, name: string): boolean {
    const widget = state.widgets.find(function (item) {
      return item.id === id;
    });
    const trimmed = name.trim();

    if (!widget || widget.closing || !trimmed) return false;

    widget.name = trimmed;

    return true;
  }

  return {
    state,
    sheetWidgets,
    canAddSheetTerminal,
    addSheetTerminal,
    initializeSheet,
    close,
    rename,
  };
}
