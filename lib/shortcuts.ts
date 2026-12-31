export function isEditableElement(element: Element | null): boolean {
  if (!element) return false;
  if (element.closest("input, textarea, select")) return true;
  const editable = element.closest("[contenteditable]");
  if (!editable) return false;
  const value = editable.getAttribute("contenteditable");
  return value === "" || value === "true" || value === "plaintext-only";
}

export function isEditableTarget(target: EventTarget | null): boolean {
  const targetElement = target instanceof Element ? target : null;
  const activeElement =
    typeof document !== "undefined" ? document.activeElement : null;
  return isEditableElement(targetElement) || isEditableElement(activeElement);
}

export function isCommandK(event: KeyboardEvent): boolean {
  return (
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "k"
  );
}
