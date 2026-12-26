// Explicit opt-in only. Any missing/unknown setting retains the full private gate.
export const publicPdfScope = process.env.PDF_TEST_SCOPE === 'public';
export const requiresPrivatePdf = publicPdfScope ? 'Public scope: original PDF bytes / physical page are not checked' : false;
