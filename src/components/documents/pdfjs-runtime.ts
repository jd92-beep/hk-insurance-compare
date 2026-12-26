// Only load the renderer after the user supplies a verified file, or the
// private preview has obtained the verified PDF bytes. Text excerpts, metadata
// and failed version checks do not need PDF.js, its fonts, or its worker.
import { GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";

GlobalWorkerOptions.workerSrc = workerUrl;
export { getDocument, TextLayer } from "pdfjs-dist/legacy/build/pdf.mjs";
