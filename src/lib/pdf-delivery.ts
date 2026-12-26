// The public build carries reviewed page references, not the private PDF
// corpus. The dev server can exercise the exact same UI against local files.
export const officialOnly = import.meta.env?.PROD === true ||
  import.meta.env?.VITE_PDF_DELIVERY === "official";
