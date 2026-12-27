// scrollIntoView on a mark also scrolls the document, hiding the PDF
// toolbar behind the sticky header. Move the PDF's own scrollport first.
export function locateSelection(host: HTMLElement, showPrice: boolean) {
  const marks = host.querySelectorAll<HTMLElement>("[data-pdf-highlight]");
  const first = marks[0];
  if (!first) return;
  const box = host.getBoundingClientRect();
  // PDF paint order can put the table heading first and the selected
  // benefit below the fold. Reveal the complete group when it fits.
  const bounds = Array.from(marks, mark => mark.getBoundingClientRect());
  const start = bounds[0];
  const end = showPrice ? bounds[bounds.length - 1] : start;
  const left = Math.min(...bounds.map(r => r.left));
  const right = Math.max(...bounds.map(r => r.right));
  const top = Math.min(...bounds.map(r => r.top));
  const bottom = Math.max(...bounds.map(r => r.bottom));
  const fits = bottom - top <= host.clientHeight - 16;
  const middle = fits ? (top + bottom) / 2 : start.top + start.height / 2;
  // On a zoomed price table the age at far left and the selected amount
  // may not fit together. Keep the amount rather than only the age.
  const target = right - left <= host.clientWidth - 16 ? { left, right } : end;
  const dx = target.right > box.left + host.clientWidth - 8 ? target.right - box.left - host.clientWidth + 8
    : Math.min(0, target.left - box.left - 8);
  host.scrollBy({
    top: middle - box.top - host.clientHeight / 2,
    left: dx, behavior: "instant",
  });

  // A drawer has its own fixed viewport; never scroll the page behind it.
  const reader = host.closest<HTMLElement>("[data-pdf-reader]");
  if (!reader || !reader.closest("[data-tour='viewer']")) return;
  const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  const tray = document.querySelector("[data-compare-tray]")?.getBoundingClientRect().top;
  const visibleBottom = Math.min(window.innerHeight, tray ?? Infinity) - 16;
  const controls = reader.getBoundingClientRect().top;
  const mark = first.getBoundingClientRect();
  const upper = controls - header - 8;
  const showGroup = fits && bottom - top <= visibleBottom - header - 8;
  const lower = (showGroup ? mark.top + (bottom - start.top) : mark.bottom) - visibleBottom;
  // Move the page only as far as necessary. If the screen is too short
  // for both controls and selection, the requested row takes priority.
  const dy = Math.max(lower, Math.min(0, upper));
  if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, behavior: "instant" });
}
