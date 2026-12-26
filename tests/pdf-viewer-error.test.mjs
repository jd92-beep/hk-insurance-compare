import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pdfViewerError } from '../src/lib/pdf-viewer-error.ts';
test('network failures and timeouts are localized and retryable', () => {
  for (const reason of [new TypeError('Failed to fetch'), new Error('未能下載 PDF，請使用原檔連結或稍後重試。')]) {
    const result = pdfViewerError(reason); assert.equal(result.retryable, true); assert.match(result.message, /下載|重試/); assert.doesNotMatch(result.message, /Failed to fetch/);
  }
  assert.equal(pdfViewerError(undefined, true).retryable, true);
  assert.equal(pdfViewerError(new TypeError('cryptographic digest failure')).retryable, false);
});
test('version, hash, content and size failures keep their explicit warning and cannot be bypassed', () => {
  for (const text of ['PDF 文件版本不符，已停止載入及高亮。', '文件未有有效版本指紋，未開啟高亮閱讀器。', '下載內容並非 PDF，未有載入。', 'PDF 超出安全閱讀大小，請使用原檔連結。']) {
    assert.deepEqual(pdfViewerError(new Error(text)), { message: text, retryable: false });
  }
});
test('unexpected english exceptions are not exposed as raw technical messages', () => {
  const result = pdfViewerError(new Error('Internal PDF parser failed'));
  assert.match(result.message, /未能載入/); assert.equal(result.retryable, false);
});
