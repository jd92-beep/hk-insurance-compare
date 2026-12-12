import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import "./harbour.css";

type Subject = "junk" | "ferry" | "flight" | "cabin" | "harbour";

// All planes share one coordinate system. No React renders or continuous loop during motion.
export default function HarbourScene({ subject = "harbour", finale = false, children, paused }: {
  subject?: Subject;
  finale?: boolean;
  children?: ReactNode;
  paused?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const cover = !!children;

  useEffect(() => {
    const stage = ref.current;
    const host = stage?.parentElement;
    if (!stage || !host) return;
    if (reduced) stage.removeAttribute("style");
    if (reduced || paused) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    let visible = true;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      const { top, height } = host.getBoundingClientRect();
      const travel = finale ? (window.innerHeight - top) / (window.innerHeight + height)
        : ((cover ? 0 : 64) - top) / height;
      stage.style.setProperty("--pass", String(Math.min(1, Math.max(0, travel))));
      stage.style.setProperty("--look-x", x + "px");
      stage.style.setProperty("--look-y", y + "px");
    };
    const schedule = () => {
      if (!frame && visible) frame = requestAnimationFrame(paint);
    };
    const reset = () => { x = y = 0; schedule(); };
    const look = (event: PointerEvent) => {
      const drag = cover && event.isPrimary && event.pointerType === "touch" && event.target === host;
      if (!drag && (!fine.matches || event.pointerType !== "mouse")) return;
      x = 2 * event.clientX / innerWidth - 1;
      y = 2 * event.clientY / innerHeight - 1;
      schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      reset();
    });
    observer.observe(host);
    host.addEventListener("pointermove", look);
    host.addEventListener("pointerleave", reset);
    fine.addEventListener("change", reset);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    paint();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", look);
      host.removeEventListener("pointerleave", reset);
      fine.removeEventListener("change", reset);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [cover, finale, reduced, paused]);

  const loading = finale ? "lazy" : "eager";
  return (
    <div ref={ref} className="harbour-scene" aria-hidden="true"
      onErrorCapture={event => {
        if (event.target instanceof HTMLImageElement) event.target.style.visibility = "hidden";
      }}
      onLoadCapture={event => {
        if (event.target instanceof HTMLImageElement) event.target.style.removeProperty("visibility");
      }}
    >
      {children ?? <>
        <img className="harbour-sky" src={finale || subject === "cabin" ? "/harbour/islands.webp" : "/harbour/victoria.webp"} alt="" loading={loading} />
        {(subject === "ferry" || subject === "harbour") && <img className="harbour-ferry" src="/harbour/ferry.webp" alt="" loading={loading} />}
        {subject === "junk" && <img className="harbour-junk" src="/harbour/junk.webp" alt="" loading={loading} />}
        {subject === "harbour" && <img className="harbour-flowers" src="/harbour/bauhinia.webp" alt="" loading={loading} />}
        {subject === "flight" && <img className="harbour-flight" src="/harbour/flight.webp" alt="" />}
        {subject === "cabin" && (
          <div className="harbour-cable">
            <img src="/harbour/cabin.webp" alt="" />
          </div>
        )}
        <svg className="harbour-gulls" viewBox="0 0 180 84" fill="none">
          <path d="M4 52Q21 48 32 60Q38 44 59 39Q40 47 34 67Q23 56 4 52ZM97 13Q114 8 127 20Q139 3 161 6Q141 9 128 27Q115 15 97 13ZM123 69Q133 66 139 73Q145 64 156 64Q145 68 140 78Q133 71 123 69Z" fill="currentColor" />
        </svg>
      </>}
    </div>
  );
}
