export interface PdfViewerError { message: string; retryable: boolean }

/** Never suppress an integrity error or offer an unverified rendering path. */
export function pdfViewerError(reason: unknown, timedOut = false): PdfViewerError {
  if (timedOut) return { message: "文件讀取逾時，請重試或使用原檔連結。", retryable: true };
  if (reason instanceof TypeError && /failed to fetch|load failed|networkerror|network request failed/i.test(reason.message)) return { message: "暫時未能下載 PDF。請檢查網絡後重試，或使用原檔連結。", retryable: true };
  if (reason instanceof Error) {
    if (reason.message === "未能下載 PDF，請使用原檔連結或稍後重試。" ||
        reason.message === "暫時未能載入官方保費表。請用上方連結開啟官方原檔。") {
      return { message: reason.message, retryable: true };
    }
    if (/[\u3400-\u9fff]/u.test(reason.message)) return { message: reason.message, retryable: false };
  }
  return { message: "未能載入 PDF，請使用原檔連結核對。", retryable: false };
}
