/** Same FNV-1a algorithm as evidenceHash; every lookup also requires exact field guards. */
export function pdfDisplayFingerprint(source: string, sha256: string, page: number, quote: string): string {
  let hash = 14695981039346656037n;
  for (const char of JSON.stringify(["pdf-display-spacing-v1", source, sha256, page, quote])) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0)!)) * 1099511628211n);
  }
  return hash.toString(16);
}
