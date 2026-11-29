import { describe, expect, it } from 'vitest';
import type { DumpEntry, KindInfo } from '../../lib/lw.js';
import type { LensManifest } from '../manifest.js';
import { bucketEntries } from './KanbanLens.js';
import { deriveColumns, sortEntries } from './TableLens.js';
import { filterLensEntries, formatFieldValue, readEntryField } from './lens-utils.js';

function makeEntry(
  partial: Partial<DumpEntry> & Pick<DumpEntry, 'type' | 'id' | 'name'>,
): DumpEntry {
  return {
    type: partial.type,
    id: partial.id,
    name: partial.name,
    relPath: `${partial.type}s/${partial.id}.md`,
    tags: partial.tags ?? [],
    inherits: partial.inherits ?? [],
    appears_in: partial.appears_in ?? null,
    status: partial.status ?? null,
    aliases: partial.aliases ?? [],
    body: partial.body ?? '',
    frontmatter: partial.frontmatter ?? {},
    properties: partial.properties ?? {},
    provenance: {},
    inheritsChain: [],
  };
}

describe('TableLens & lens-utils', () => {
  it('filters entries by kinds, tags, status, and inherits', () => {
    const entries = [
      makeEntry({ type: 'idea', id: 'a', name: 'Alpha', status: 'draft', tags: ['ai'] }),
      makeEntry({ type: 'project', id: 'b', name: 'Beta', status: 'canon', tags: ['electronics'] }),
      makeEntry({ type: 'note', id: 'c', name: 'Gamma', status: 'canon', tags: ['ai'] }),
    ];
    expect(
      filterLensEntries(entries, { kinds: ['idea', 'project'] }).map((e) => e.id),
    ).toEqual(['a', 'b']);
    expect(
      filterLensEntries(entries, { filter: { tags: ['ai'] } }).map((e) => e.id),
    ).toEqual(['a', 'c']);
    expect(
      filterLensEntries(entries, { filter: { status: 'canon' } }).map((e) => e.id),
    ).toEqual(['b', 'c']);
  });

  it('derives columns from manifest.fields when set, or infers from Kind schemas', () => {
    const kinds: KindInfo[] = [
      {
        id: 'idea',
        name: 'Idea',
        echoPrefix: 'idea',
        aliases: [],
        storage: 'ideas',
        builtin: false,
        source: 'kinds/idea.md',
        description: '',
        properties: {
          stage: { type: 'enum', options: ['idea', 'exploring'] },
          priority: { type: 'enum', options: ['low', 'high'] },
        },
      },
    ];
    const entries = [
      makeEntry({
        type: 'idea',
        id: 'a',
        name: 'Alpha',
        properties: { stage: 'idea', custom_extra: 'x' },
      }),
    ];

    const explicit: Pick<LensManifest, 'fields' | 'kinds'> = {
      fields: ['name', 'stage', 'tags'],
      kinds: ['idea'],
    };
    expect(deriveColumns(explicit, entries, kinds)).toEqual(['name', 'stage', 'tags']);

    const inferred: Pick<LensManifest, 'fields' | 'kinds'> = {
      kinds: ['idea'],
    };
    expect(deriveColumns(inferred, entries, kinds)).toEqual([
      'name',
      'type',
      'stage',
      'priority',
      'custom_extra',
      'tags',
    ]);
  });

  it('sorts entries ascending and descending with empty values last when ascending', () => {
    const a = makeEntry({
      type: 'idea',
      id: 'a',
      name: 'Alpha',
      properties: { priority: 'medium' },
    });
    const b = makeEntry({
      type: 'idea',
      id: 'b',
      name: 'Beta',
      properties: { priority: 'high' },
    });
    const c = makeEntry({
      type: 'idea',
      id: 'c',
      name: 'Gamma',
      properties: {},
    });

    expect(sortEntries([a, b, c], 'priority', 'asc').map((e) => e.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(sortEntries([a, b, c], 'priority', 'desc').map((e) => e.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('reads and formats top-level and property fields uniformly', () => {
    const e = makeEntry({
      type: 'project',
      id: 'p1',
      name: 'Project One',
      tags: ['electronics', 'ai'],
      properties: { stage: 'in-progress' },
    });
    expect(readEntryField(e, 'name')).toBe('Project One');
    expect(readEntryField(e, 'stage')).toBe('in-progress');
    expect(formatFieldValue(readEntryField(e, 'tags'))).toBe('electronics, ai');
  });

  it('pre-seeds empty Kanban columns in seed order', () => {
    const e = makeEntry({
      type: 'project',
      id: 'p1',
      name: 'Project One',
      properties: { stage: 'in-progress' },
    });
    const groups = bucketEntries([e], 'stage', ['idea', 'in-progress', 'paused', 'completed']);
    expect(Array.from(groups.keys())).toEqual(['idea', 'in-progress', 'paused', 'completed']);
    expect(groups.get('in-progress')).toHaveLength(1);
    expect(groups.get('paused')).toHaveLength(0);
  });

  it('computes a clean summary preview from markdown body unless explicitly set', () => {
    const derived = makeEntry({
      type: 'idea',
      id: 'x',
      name: 'X',
      body: '### Idea/Pitch\n\n- **Bold** first `line` of the note.\n- Second line',
    });
    expect(readEntryField(derived, 'summary')).toBe('Bold first line of the note.');

    const explicit = makeEntry({
      type: 'note',
      id: 'y',
      name: 'Y',
      body: 'Longer markdown body.',
      properties: { summary: 'Custom override' },
    });
    expect(readEntryField(explicit, 'summary')).toBe('Custom override');
  });
});
