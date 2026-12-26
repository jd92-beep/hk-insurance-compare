/** Focus captured at the moment a controlled dialog opens (no Radix Trigger). */
export interface DialogFocusOrigin {
  element: HTMLElement | null;
  pathname: string;
}

export function captureDialogFocus(doc: Document = document, pathname: string = window.location.pathname): DialogFocusOrigin {
  const active = doc.activeElement;
  return { element: active instanceof HTMLElement && active !== doc.body ? active : null, pathname };
}

/** Restore after the portal has closed, but never steal focus from navigation,
 * another modal, or a user who has already moved to another control. */
export function restoreDialogFocus(origin: DialogFocusOrigin | null, closing: HTMLElement | null, fallback?: () => HTMLElement | null): void {
  if (!origin) return;
  requestAnimationFrame(() => {
    if (window.location.pathname !== origin.pathname || document.querySelector('[role="dialog"][data-state="open"]')) return;
    const active = document.activeElement;
    if (active && active !== document.body && active !== origin.element && !closing?.contains(active)) return;
    const candidate = origin.element;
    const usable = candidate?.isConnected && !candidate.matches(':disabled, [aria-disabled="true"]') && candidate.getClientRects().length > 0;
    const target = usable ? candidate : fallback?.();
    if (target?.isConnected && !target.matches(':disabled, [aria-disabled="true"]') && target.getClientRects().length > 0) {
      target.focus({ preventScroll: true });
    }
  });
}
