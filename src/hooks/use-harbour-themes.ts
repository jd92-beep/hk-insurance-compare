import { useEffect, useState, type RefObject } from "react";

const THEME_MS = 60_000;
const DIALOG = 'dialog[open], :is([role="dialog"], [role="alertdialog"]):not([hidden], [aria-hidden="true"], [data-state="closed"])';

export function useHarbourThemes(hostRef: RefObject<HTMLElement | null>, reduced: boolean, count: number) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const playing = visible && !paused && !reduced;
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden && !document.querySelector(DIALOG));
    const viewport = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      sync();
    });
    viewport.observe(host);
    document.addEventListener("visibilitychange", sync);
    // Search and the mobile drawer mount in portals outside the hero.
    const dialogs = new MutationObserver(sync);
    dialogs.observe(document.body, {
      childList: true, subtree: true, attributeFilter: ["open", "hidden", "aria-hidden", "data-state"],
    });
    return () => {
      viewport.disconnect();
      dialogs.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [hostRef]);

  // A horizontal swipe on the artwork is optional. Leave vertical scrolling,
  // zooming and all gestures on search, links and controls to the browser.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let start: PointerEvent | undefined;
    const down = (event: PointerEvent) => {
      start = event.pointerType === "touch" && event.isPrimary && event.target === host ? event : undefined;
    };
    const up = (event: PointerEvent) => {
      if (!start || event.pointerId !== start.pointerId) return;
      const dx = event.clientX - start.clientX;
      const dy = event.clientY - start.clientY;
      start = undefined;
      if (Math.abs(dx) < Math.max(48, Math.abs(dy) * 1.5)) return;
      setIndex(current => (current + (dx < 0 ? 1 : -1) + count) % count);
    };
    const cancel = () => { start = undefined; };
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointerup", up);
    host.addEventListener("pointercancel", cancel);
    return () => {
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", cancel);
    };
  }, [count, hostRef]);

  // Give each visible theme a full minute, including after manual selection.
  // Ordinary pointer movement and typing should never postpone the next slide.
  useEffect(() => {
    if (!playing || count < 2) return;
    const timer = window.setTimeout(() => setIndex((index + 1) % count), THEME_MS);
    return () => window.clearTimeout(timer);
  }, [count, index, playing]);

  return { index, select: setIndex, paused, togglePause: () => setPaused(value => !value), playing };
}
