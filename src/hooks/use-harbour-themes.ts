import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const IDLE_MS = 20_000;
const THEME_MS = 10_000;
const ACTIVITY = ["pointermove", "pointerdown", "touchstart", "keydown", "click", "scroll"];
const DIALOG = 'dialog[open], :is([role="dialog"], [role="alertdialog"]):not([hidden], [aria-hidden="true"], [data-state="closed"])';

export function useHarbourThemes(hostRef: RefObject<HTMLElement | null>, reduced: boolean, count: number) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const playing = visible && !paused && !reduced;
  const idleUntil = useRef(0);
  const firstDelay = useRef(IDLE_MS);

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

  // High-frequency pointer/scroll events only move the deadline, never recreate a timer.
  const activity = useCallback(() => {
    idleUntil.current = performance.now() + IDLE_MS;
  }, []);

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
      activity();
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
  }, [activity, count, hostRef]);

  useEffect(() => {
    if (!playing) return;
    idleUntil.current = 0;
    function tick() {
      const remaining = idleUntil.current - performance.now();
      if (remaining > 0) {
        timer = window.setTimeout(tick, Math.ceil(remaining));
        return;
      }
      setIndex(current => (current + 1) % count);
      timer = window.setTimeout(tick, THEME_MS);
    }
    let timer = window.setTimeout(tick, firstDelay.current);
    firstDelay.current = IDLE_MS;
    for (const event of ACTIVITY) window.addEventListener(event, activity, { capture: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const event of ACTIVITY) window.removeEventListener(event, activity, true);
    };
  }, [activity, count, playing]);

  function select(n: number) {
    activity();
    setIndex(n);
  }

  function togglePause() {
    if (paused) firstDelay.current = THEME_MS;
    setPaused(!paused);
  }

  return { index, select, paused, togglePause, playing };
}
