import { reactive } from "vue";

type TerminalWidget = { id: number; name: string; closing: boolean };
type WidgetState = { widgets: TerminalWidget[]; activeId: number | null; nextId: number };

export function useTerminalWidgets(closeSession: (id: number) => Promise<void>) {
  const state: WidgetState =
    import.meta.hot?.data.terminalWidgets ??
    reactive<WidgetState>({
      widgets: [],
      activeId: null,
      nextId: -1,
    });

  for (const widget of state.widgets) {
    widget.name ??= "Terminal";
  }

  if (import.meta.hot) {
    import.meta.hot.dispose(function (data) {
      data.terminalWidgets = state;
    });
  }

  // Widget IDs stay separate from the terminal workspace's positive IDs.
  function add(): number {
    const id = state.nextId--;
    state.widgets.push({ id, name: "Terminal", closing: false });
    state.activeId = id;

    return id;
  }

  function setOpen(id: number, open: boolean): void {
    if (open) state.activeId = id;
    else if (state.activeId === id) state.activeId = null;
  }

  function toggle(id: number): void {
    setOpen(id, state.activeId !== id);
  }

  async function close(id: number): Promise<void> {
    const widget = state.widgets.find(function (item) {
      return item.id === id;
    });

    if (!widget || widget.closing) return;

    widget.closing = true;

    try {
      await closeSession(id);
      setOpen(id, false);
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

  return { state, add, toggle, setOpen, close, rename };
}
