import { beforeEach, describe, expect, it } from 'vitest';
import { getSections } from '../state/sections.js';
import {
  _resetCatalogBoot,
  activeLenses,
  applySagaLenses,
  bootLensCatalog,
} from './catalog.js';
import {
  _resetLoom,
  getLensManifest,
  listLensManifests,
  registerLensManifest,
} from './registry.js';

describe('Loom lens catalog', () => {
  beforeEach(() => {
    _resetLoom();
    _resetCatalogBoot();
  });

  it('boot registers all built-in lenses', () => {
    bootLensCatalog();
    const ids = listLensManifests().map((m) => m.id).sort();
    expect(ids).toEqual([
      'codex',
      'constellation',
      'integrity',
      'lexicon',
      'sigils',
      'story',
      'threads',
      'traces',
      'versions',
    ]);
    for (const m of activeLenses()) {
      expect(m.builtin).toBe(true);
    }
  });

  it('boot is idempotent', () => {
    bootLensCatalog();
    bootLensCatalog();
    expect(listLensManifests()).toHaveLength(9);
  });

  it('saga manifest with same id overrides built-in (last write wins)', () => {
    bootLensCatalog();
    registerLensManifest({
      id: 'codex',
      name: 'Custom Codex',
      renderer: 'list',
      builtin: false,
      source: '.loreweave/lenses/codex.yaml',
    });
    const m = getLensManifest('codex');
    expect(m?.name).toBe('Custom Codex');
    expect(m?.builtin).toBe(false);
    expect(m?.source).toBe('.loreweave/lenses/codex.yaml');
  });

  it('user-defined manifest with new id appears alongside builtins', () => {
    bootLensCatalog();
    registerLensManifest({
      id: 'northern-characters',
      name: 'Northern Characters',
      renderer: 'list',
      kinds: ['character'],
      filter: { inherits: ['northern-kingdom'] },
      builtin: false,
    });
    expect(listLensManifests()).toHaveLength(10);
    expect(getLensManifest('northern-characters')?.kinds).toEqual([
      'character',
    ]);
  });

  it('applySagaLenses resets prior saga lenses, merges hidden overrides, and respects order', () => {
    bootLensCatalog();
    applySagaLenses([
      { id: 'old-lens', name: 'Old', renderer: 'list' },
    ]);
    expect(getLensManifest('old-lens')).toBeDefined();

    // Switching to another saga removes old-lens and applies new overrides cleanly.
    applySagaLenses([
      { id: 'story', hidden: true },
      { id: 'lexicon', hidden: true },
      { id: 'overview', name: 'Overview', renderer: 'table', order: 1 },
    ]);

    expect(getLensManifest('old-lens')).toBeUndefined();
    const story = getLensManifest('story');
    expect(story?.hidden).toBe(true);
    expect(story?.name).toBe('Story');
    expect(story?.renderer).toBe('prose');

    const sectionIds = getSections().map((s) => s.id);
    expect(sectionIds[0]).toBe('overview');
    expect(sectionIds).not.toContain('story');
    expect(sectionIds).not.toContain('lexicon');
  });
});
