import test from 'node:test';
import assert from 'node:assert/strict';
import { captureDialogFocus, restoreDialogFocus } from '../src/lib/dialog-focus.ts';

class Element {
  constructor({ connected = true, disabled = false, visible = true } = {}) {
    Object.assign(this, { isConnected: connected, disabled, visible, focused: false });
  }
  matches() { return this.disabled; }
  getClientRects() { return this.visible ? [1] : []; }
  contains(other) { return this.child === other; }
  focus() { this.focused = true; document.activeElement = this; }
}
function fixture() {
  const saved = { HTMLElement: globalThis.HTMLElement, document: globalThis.document, window: globalThis.window, requestAnimationFrame: globalThis.requestAnimationFrame };
  globalThis.HTMLElement = Element;
  const body = new Element();
  globalThis.document = { body, activeElement: body, modal: false, querySelector() { return this.modal ? {} : null; } };
  globalThis.window = { location: { pathname: '/compare' } };
  const queue = [];
  globalThis.requestAnimationFrame = fn => queue.push(fn);
  return { body, flush: () => queue.splice(0).forEach(fn => fn()), cleanup: () => Object.assign(globalThis, saved) };
}

test('controlled dialog returns to its actual opener after portal closes', () => {
  const f = fixture(); try {
    const opener = new Element(), dialog = new Element(); document.activeElement = opener;
    const origin = captureDialogFocus(); document.activeElement = f.body;
    restoreDialogFocus(origin, dialog); f.flush(); assert.equal(document.activeElement, opener);
  } finally { f.cleanup(); }
});

test('unavailable opener uses the stable comparison heading, but never a disabled one', () => {
  const f = fixture(); try {
    const opener = new Element({ connected: false }), fallback = new Element(), dialog = new Element();
    document.activeElement = opener; const origin = captureDialogFocus(); document.activeElement = f.body;
    restoreDialogFocus(origin, dialog, () => fallback); f.flush(); assert.equal(document.activeElement, fallback);
    fallback.disabled = true; document.activeElement = f.body;
    restoreDialogFocus(origin, dialog, () => fallback); f.flush(); assert.equal(document.activeElement, f.body);
  } finally { f.cleanup(); }
});

test('navigation, another open modal and deliberate focus movement suppress restoration', () => {
  const f = fixture(); try {
    const opener = new Element(), dialog = new Element(), moved = new Element(); document.activeElement = opener;
    const origin = captureDialogFocus(); document.activeElement = f.body;
    restoreDialogFocus(origin, dialog); window.location.pathname = '/product/other'; f.flush(); assert.equal(document.activeElement, f.body);
    window.location.pathname = '/compare'; document.modal = true;
    restoreDialogFocus(origin, dialog); f.flush(); assert.equal(document.activeElement, f.body);
    document.modal = false; document.activeElement = moved;
    restoreDialogFocus(origin, dialog); f.flush(); assert.equal(document.activeElement, moved);
  } finally { f.cleanup(); }
});
