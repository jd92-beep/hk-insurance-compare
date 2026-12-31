// The public build carries reviewed page references, not the private PDF
// corpus. Public links point to issuers; the viewer loads a separate,
// hash-addressed mirror. Private development uses local originals.
export const officialOnly = import.meta.env?.PROD === true ||
  import.meta.env?.VITE_PDF_DELIVERY === "official";
