import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { buildAsyncApi } from './asyncapi.js';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');

const releaseVersion = (JSON.parse(read('../../../package.json')) as { version?: string }).version;

describe('versioning', () => {
  it('has a semantic version in the root package.json, the single source of truth', () => {
    expect(releaseVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('documents the same version in openapi.yaml (run `npm version` to bump)', () => {
    const spec = parse(read('../openapi.yaml')) as { info: { version: string } };
    expect(spec.info.version).toBe(releaseVersion);
  });

  it('documents the same version in the AsyncAPI document', () => {
    expect(buildAsyncApi().info.version).toBe(releaseVersion);
  });
});
