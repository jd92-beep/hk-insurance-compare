// scrollIntoView on a mark also scrolls the document, hiding the PDF
// toolbar behind the sticky header. Move the PDF's own scrollport first.
export function locateSelection(host: HTMLElement, showPrice: boolean) {
  const marks = host.querySelectorAll<HTMLElement>("[data-pdf-highlight]");
  const first = marks[0];
  if (!first) return;
  const box = host.getBoundingClientRect();
  const start = first.getBoundingClientRect();
  const end = (showPrice ? marks[marks.length - 1] : first).getBoundingClientRect();
  const left = Math.min(start.left, end.left);
  const right = Math.max(start.right, end.right);
  // On a zoomed price table the age at far left and the selected amount
  // may not fit together. Keep the amount rather than only the age.
  const target = right - left <= host.clientWidth - 16 ? { left, right } : end;
  const dx = target.right > box.left + host.clientWidth - 8 ? target.right - box.left - host.clientWidth + 8
    : Math.min(0, target.left - box.left - 8);
  host.scrollBy({
    top: start.top + start.height / 2 - box.top - host.clientHeight / 2,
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
  const lower = mark.bottom - visibleBottom;
  // Move the page only as far as necessary. If the screen is too short
  // for both controls and selection, the requested row takes priority.
  const dy = Math.max(lower, Math.min(0, upper));
  if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, behavior: "instant" });
}
