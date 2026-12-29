import test from 'node:test';
import assert from 'node:assert/strict';
import { locateSelection } from '../src/components/documents/locate-selection.ts';

function drawer({ scrollTop = 0, scrollHeight = 627, y = 678, transcript = true, x = 110 } = {}) {
  const rect = (left, top, width, height) => ({ getBoundingClientRect: () =>
    ({ top: top - scrollTop, bottom: top + height - scrollTop, left, right:left+width, width, height }) });
  const marks = [rect(38, y, 25, 8), rect(x, y, 58, 8)];
  const toggle = rect(12,313,246,40);
  const host = {
    clientWidth:390, clientHeight:568, scrollHeight, scrollTop,
    getBoundingClientRect: () => ({ top:276, left:0 }),
    querySelectorAll: selector => { assert.equal(selector,'[data-pdf-highlight]'); return marks; },
    querySelector: selector => { assert.equal(selector,'[data-pdf-a11y-selection] summary'); return transcript ? toggle : null; },
    closest: () => null,
    scrollBy: pos => {
      host.scrollTop=Math.max(0, Math.min(scrollHeight-host.clientHeight, host.scrollTop+pos.top));
      host.dx=pos.left;
    },
  };
  locateSelection(host, true);
  return host;
}

test('390px F00050: short document clamps centring into the transcript; show both', () => {
  for(const scrollTop of [0, 59]) {
    const view = drawer({scrollTop,x:501});
    assert.equal(view.scrollTop,0);
    assert.equal(view.dx,177);
  }
});
test('a transcript never prevents a jump to a low row or a necessary horizontal correction', () => {
  assert.equal(drawer({transcript:false}).scrollTop,59);
  assert.equal(drawer({y:887}).scrollTop,59);
  const tall=drawer({scrollHeight:2050,y:1580,x:540});
  assert.equal(tall.scrollTop,1024);
  assert.equal(tall.dx,216);
});
