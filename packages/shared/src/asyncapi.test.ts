import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAsyncApi } from './asyncapi.js';

describe('buildAsyncApi', () => {
  const doc = buildAsyncApi();

  it('documents every client and server message type', () => {
    expect(Object.keys(doc.components.messages).sort()).toEqual([
      'error',
      'input',
      'lobby',
      'roundOver',
      'roundStarted',
      'snapshot',
      'start',
    ]);
  });

  it('is in sync with the committed asyncapi.json (run `npm run gen:asyncapi`)', () => {
    const committed = JSON.parse(
      readFileSync(new URL('../asyncapi.json', import.meta.url), 'utf8'),
    ) as unknown;
    expect(committed).toEqual(JSON.parse(JSON.stringify(doc)));
  });
});
