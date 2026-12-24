// Dead keys of macOS (Option+n, e, i, u and `) in the order of events of each browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';

// The parts of the DOM that Input uses.
class Element extends EventTarget {
  style = {};
  value = '';
  accent = null; // being composed
  focus() {}
  blur() {
    this.dispatchEvent(new Event('blur'));
    if (this.accent) this.endComposition(this.accent);
  }
  send(type, properties) {
    this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), properties));
  }
  startComposition(accent) {
    this.accent = this.value = accent;
    this.send('compositionstart', { data: '' });
    this.send('compositionupdate', { data: accent });
  }
  endComposition(text) {
    this.accent = null;
    this.value = text;
    this.send('compositionend', { data: text });
  }
}

globalThis.window = globalThis;
globalThis.document = {
  createElement: () => new Element(),
  body: { appendChild() {}, removeChild() {} },
};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: MAC } });

const { Input } = await import('./editor.js');
const { convertKeyEvent } = await import('./keyevent.js');

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup() {
  const received = [];
  const { input } = new Input({
    option: {},
    emitInput(event) {
      const key = convertKeyEvent(event);
      if (key) received.push((key.meta ? 'M-' : '') + key.key);
    },
    emitInputString(string) {
      if (string) received.push(string);
    },
  });
  return { input, received };
}

const key = (code, key, altKey = false, isComposing = false) =>
  ({ code, key, altKey, isComposing, ctrlKey: false, metaKey: false, shiftKey: false });

async function pressDeadKey(input, browser, side, code, accent) {
  input.send('keydown', key(side, 'Alt', true));
  if (browser === 'webkit') {
    input.startComposition(accent);
    input.send('keydown', key(code, 'Dead', true, true));
  } else {
    input.send('keydown', key(code, 'Dead', true));
    input.startComposition(accent);
  }
  await nextTask();
  input.send('keyup', key(code, 'Dead', true));
  input.send('keyup', key(side, 'Alt'));
}

for (const browser of ['webkit', 'chrome']) {
  test(`${browser}: left Option with a dead key is Meta`, async () => {
    const { input, received } = setup();
    await pressDeadKey(input, browser, 'AltLeft', 'KeyN', '˜');
    await pressDeadKey(input, browser, 'AltLeft', 'KeyN', '˜');
    await pressDeadKey(input, browser, 'AltLeft', 'Backquote', '`');
    input.send('keydown', key('KeyA', 'a')); // not swallowed by a composition
    await nextTask();
    assert.deepEqual(received, ['M-n', 'M-n', 'M-`', 'a']);
  });

  test(`${browser}: right Option still types accents`, async () => {
    const { input, received } = setup();
    await pressDeadKey(input, browser, 'AltRight', 'KeyE', '´');
    if (browser === 'webkit') {
      input.endComposition('á');
      input.send('keydown', key('KeyA', 'a'));
    } else {
      input.send('keydown', key('KeyA', 'a', false, true));
      input.endComposition('á');
    }
    await nextTask();
    assert.deepEqual(received, ['á']);
  });
}
