// The Super key outside macOS, where plain characters arrive as input events instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';

class Element extends EventTarget {
  style = {};
  value = '';
  focus() {}
  blur() {}
}

globalThis.window = globalThis;
globalThis.document = {
  createElement: () => new Element(),
  body: { appendChild() {}, removeChild() {} },
};
Object.defineProperty(globalThis, 'navigator', {
  value: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15' },
});

const { Input } = await import('./editor.js');
const { convertKeyEvent } = await import('./keyevent.js');

async function press(properties) {
  const received = [];
  const { input } = new Input({
    option: {},
    emitInput(event) {
      const key = convertKeyEvent(event);
      if (key) received.push(key);
    },
    emitInputString() {},
  });
  const event = Object.assign(new Event('keydown', { cancelable: true }), {
    altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, isComposing: false,
  }, properties);
  input.dispatchEvent(event);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { received, typed: !event.defaultPrevented };
}

test('Super with a character is a key, and does not type it', async () => {
  for (const [code, key] of [['KeyJ', 'j'], ['KeyK', 'k'], ['KeyL', 'l'], ['Semicolon', ';']]) {
    assert.deepEqual(await press({ code, key, metaKey: true }), {
      received: [{ key, ctrl: false, meta: false, super: true, shift: false }],
      typed: false,
    });
  }
});

test('a plain character is still typed', async () => {
  assert.deepEqual(await press({ code: 'KeyJ', key: 'j' }), { received: [], typed: true });
});

test('Super alone is not a key', async () => {
  for (const key of ['Super', 'Meta', 'OS']) {
    assert.deepEqual((await press({ code: 'OSLeft', key })).received, []);
  }
});
