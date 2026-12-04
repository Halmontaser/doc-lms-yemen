import test from 'node:test';
import assert from 'node:assert/strict';
import { copyTextToClipboard } from '../src/lib/clipboard';

test('copyTextToClipboard: handles NotAllowedError without unhandled rejection and uses execCommand fallback', async () => {
  const originalNavigator = globalThis.navigator;
  const originalDocument = globalThis.document;

  let unhandled = false;
  const onUnhandled = () => {
    unhandled = true;
  };
  process.on('unhandledRejection', onUnhandled);

  let appended = false;
  let removed = false;
  let execCopyCalled = false;

  const fakeTextArea = {
    value: '',
    style: {} as Record<string, string>,
    setAttribute: () => {},
    focus: () => {},
    select: () => {},
    setSelectionRange: () => {},
  };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: async () => {
          const err = new Error('Write permission denied.');
          err.name = 'NotAllowedError';
          throw err;
        },
      },
    },
  });

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: () => fakeTextArea,
      body: {
        appendChild: () => {
          appended = true;
        },
        removeChild: () => {
          removed = true;
        },
      },
      execCommand: (cmd: string) => {
        if (cmd === 'copy') execCopyCalled = true;
        return true;
      },
    },
  });

  try {
    const ok = await copyTextToClipboard('https://lms-yemen.com/quiz/123');
    assert.strictEqual(ok, true);
    assert.strictEqual(appended, true);
    assert.strictEqual(execCopyCalled, true);
    assert.strictEqual(removed, true);
    assert.strictEqual(fakeTextArea.value, 'https://lms-yemen.com/quiz/123');
    assert.strictEqual(unhandled, false);
  } finally {
    process.off('unhandledRejection', onUnhandled);
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: originalNavigator });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: originalDocument });
  }
});

test('copyTextToClipboard: returns false safely when both Clipboard API and execCommand fail', async () => {
  const originalNavigator = globalThis.navigator;
  const originalDocument = globalThis.document;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: async () => {
          throw new Error('NotAllowedError: Write permission denied.');
        },
      },
    },
  });

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: undefined,
  });

  try {
    const ok = await copyTextToClipboard('test');
    assert.strictEqual(ok, false);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: originalNavigator });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: originalDocument });
  }
});
