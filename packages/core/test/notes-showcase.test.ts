import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSaga, validateSaga } from '../src/index.js';

const SHOWCASE_SAGA = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  'fixtures',
  'notes-showcase',
);

describe('fixtures/notes-showcase', () => {
  it('loads custom kinds, entries, sigils, and traces with zero diagnostics', async () => {
    const saga = await loadSaga(SHOWCASE_SAGA);
    expect(saga.manifest.id).toBe('notes-showcase');
    expect(saga.kinds?.byId.has('idea')).toBe(true);
    expect(saga.kinds?.byId.has('project')).toBe(true);
    expect(saga.kinds?.byId.has('note')).toBe(true);

    const types = new Set(saga.entries.map((e) => e.frontmatter.type));
    expect(types.has('idea')).toBe(true);
    expect(types.has('project')).toBe(true);
    expect(types.has('note')).toBe(true);
    expect(types.has('sigil')).toBe(true);
    expect(saga.traces.length).toBeGreaterThanOrEqual(2);

    const diagnostics = validateSaga(saga);
    expect(diagnostics).toEqual([]);
  });
});
