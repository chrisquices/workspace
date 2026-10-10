export function handleChatTyping(event: KeyboardEvent, focused: boolean, input?: HTMLTextAreaElement): void {
  if (
    !focused ||
    !input ||
    input.disabled ||
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.key.length !== 1
  ) {
    return;
  }

  const target = event.target;

  if (!(target instanceof HTMLElement) || target.isContentEditable) return;
  if (target.closest('input, textarea, select, button, a, summary, [role="dialog"], [role="menu"], [role="listbox"], [role="combobox"], [role="textbox"]')) return;

  event.preventDefault();
  input.focus({ preventScroll: true });
  input.setRangeText(event.key, input.value.length, input.value.length, "end");
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
