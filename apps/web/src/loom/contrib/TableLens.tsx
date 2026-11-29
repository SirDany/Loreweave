/**
 * Sortable, filterable table overview renderer for Loom Lenses.
 *
 * Designed for structured overview workflows (ideas, projects, notes,
 * characters, locations, custom kinds) where writers want a bird's-eye
 * view of entries and their metadata without manual query syntax.
 */
import { ArrowDown, ArrowUp, ArrowUpDown, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { DumpEntry, KindInfo } from '../../lib/lw.js';
import { cn } from '../../lib/utils.js';
import type { LensManifest } from '../manifest.js';
import {
  filterLensEntries,
  formatFieldValue,
  readEntryField,
} from './lens-utils.js';

export interface TableLensProps {
  manifest: LensManifest;
  entries: DumpEntry[];
  kinds?: KindInfo[];
  selectionKey?: string;
  onSelect?: (key: string) => void;
  onNewEntry?: (kindId: string) => void;
}

const DEFAULT_CORE_COLUMNS = ['name', 'type'];
const BADGE_COLUMNS = new Set([
  'type',
  'status',
  'stage',
  'priority',
  'effort',
  'difficulty',
  'category',
  'domain',
]);

/**
 * Derive the ordered list of columns for `TableLens`. Uses `manifest.fields`
 * when specified; otherwise combines `name` + `type` with discovered
 * Kind schema properties (or entry property keys) and `tags`.
 */
export function deriveColumns(
  manifest: Pick<LensManifest, 'fields' | 'kinds'>,
  entries: DumpEntry[],
  kinds: KindInfo[] = [],
): string[] {
  if (manifest.fields && manifest.fields.length > 0) {
    return [...manifest.fields];
  }

  const cols: string[] = [...DEFAULT_CORE_COLUMNS];
  const seen = new Set<string>(cols);

  const relevantKindIds =
    manifest.kinds && manifest.kinds.length > 0
      ? new Set(manifest.kinds)
      : new Set(entries.map((e) => e.type));

  for (const k of kinds) {
    if (!relevantKindIds.has(k.id)) continue;
    for (const propName of Object.keys(k.properties ?? {})) {
      if (!seen.has(propName)) {
        seen.add(propName);
        cols.push(propName);
      }
    }
  }

  for (const e of entries) {
    for (const propName of Object.keys(e.properties ?? {})) {
      if (!seen.has(propName)) {
        seen.add(propName);
        cols.push(propName);
      }
    }
  }

  if (!seen.has('tags')) cols.push('tags');
  return cols;
}

/**
 * Sort `entries` by `sortBy` field in the requested direction. Empty/missing
 * values sort after populated values in ascending mode.
 */
export function sortEntries(
  entries: DumpEntry[],
  sortBy: string,
  direction: 'asc' | 'desc' = 'asc',
): DumpEntry[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...entries].sort((a, b) => {
    const va = readEntryField(a, sortBy);
    const vb = readEntryField(b, sortBy);
    const emptyA =
      va === undefined || va === null || va === '' || (Array.isArray(va) && va.length === 0);
    const emptyB =
      vb === undefined || vb === null || vb === '' || (Array.isArray(vb) && vb.length === 0);
    if (emptyA && emptyB) return (a.name || a.id).localeCompare(b.name || b.id);
    if (emptyA) return 1;
    if (emptyB) return -1;

    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * dir;
    }
    const sa = formatFieldValue(va);
    const sb = formatFieldValue(vb);
    const cmp = sa.localeCompare(sb, undefined, { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp * dir;
    return (a.name || a.id).localeCompare(b.name || b.id);
  });
}

function badgeTone(col: string, val: string): string {
  const v = val.toLowerCase();
  if (col === 'priority') {
    if (v === 'high') return 'border-rose-500/40 bg-rose-500/15 text-rose-300';
    if (v === 'medium') return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    if (v === 'low') return 'border-border/70 bg-muted/60 text-muted-foreground';
  }
  if (col === 'stage' || col === 'status') {
    if (v === 'in-progress' || v === 'canon' || v === 'exploring') {
      return 'border-primary/45 bg-primary/15 text-primary';
    }
    if (v === 'completed' || v === 'done' || v === 'promoted') {
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    }
    if (v === 'paused' || v === 'archived') {
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    }
    if (v === 'idea' || v === 'draft' || v === 'planning') {
      return 'border-sky-500/40 bg-sky-500/15 text-sky-300';
    }
  }
  if (col === 'effort' || col === 'difficulty') {
    if (v === 'heavy') return 'border-rose-500/35 bg-rose-500/10 text-rose-300';
    if (v === 'medium') return 'border-amber-500/35 bg-amber-500/10 text-amber-300';
    if (v === 'light') return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300';
  }
  return 'border-border/70 bg-background/60 text-foreground/85';
}

export function TableLens({
  manifest,
  entries,
  kinds = [],
  selectionKey,
  onSelect,
  onNewEntry,
}: TableLensProps) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>(manifest.sortBy ?? 'name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const baseEntries = useMemo(
    () => filterLensEntries(entries, manifest),
    [entries, manifest],
  );

  const columns = useMemo(
    () => deriveColumns(manifest, baseEntries, kinds),
    [manifest, baseEntries, kinds],
  );

  const availableKinds = useMemo(() => {
    const set = new Set<string>();
    for (const e of baseEntries) set.add(e.type);
    return Array.from(set).sort();
  }, [baseEntries]);

  const creatableKinds = useMemo(() => {
    if (manifest.kinds && manifest.kinds.length > 0) return manifest.kinds;
    if (availableKinds.length > 0) return availableKinds;
    return kinds.map((k) => k.id);
  }, [manifest.kinds, availableKinds, kinds]);

  const groupOptions = useMemo(() => {
    if (!manifest.groupBy) return [];
    const values = new Set<string>();
    for (const e of baseEntries) {
      const v = readEntryField(e, manifest.groupBy);
      const label = v == null || v === '' ? '(unset)' : formatFieldValue(v);
      values.add(label);
    }
    return Array.from(values);
  }, [baseEntries, manifest.groupBy]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = baseEntries.filter((e) => {
      if (kindFilter !== 'all' && e.type !== kindFilter) return false;
      if (manifest.groupBy && groupFilter !== 'all') {
        const v = readEntryField(e, manifest.groupBy);
        const label = v == null || v === '' ? '(unset)' : formatFieldValue(v);
        if (label !== groupFilter) return false;
      }
      if (!q) return true;
      if (e.name.toLowerCase().includes(q)) return true;
      if (e.id.toLowerCase().includes(q)) return true;
      if (e.type.toLowerCase().includes(q)) return true;
      if (e.aliases.some((a) => a.toLowerCase().includes(q))) return true;
      if (e.tags.some((t) => t.toLowerCase().includes(q))) return true;
      if (e.body.toLowerCase().includes(q)) return true;
      for (const col of columns) {
        if (formatFieldValue(readEntryField(e, col)).toLowerCase().includes(q)) {
          return true;
        }
      }
      return false;
    });
    return sortEntries(list, sortBy, sortDir);
  }, [baseEntries, kindFilter, groupFilter, manifest.groupBy, query, columns, sortBy, sortDir]);

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const kindNameFor = (id: string) =>
    kinds.find((k) => k.id === id)?.name ?? id;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden animate-panel-enter">
      {/* Header + Toolbar */}
      <div className="shrink-0 border-b border-border/70 bg-card/35 px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {manifest.name}
              </h2>
              <span className="rounded-full border border-border/70 bg-background/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                {filtered.length}
                {filtered.length !== baseEntries.length ? ` / ${baseEntries.length}` : ''}
              </span>
            </div>
            {manifest.description && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {manifest.description}
              </p>
            )}
          </div>

          {onNewEntry && creatableKinds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {creatableKinds.slice(0, 3).map((kId) => (
                <button
                  key={kId}
                  type="button"
                  onClick={() => onNewEntry(kId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/25 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New {kindNameFor(kId)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Search + Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter rows by title, tags, text, or properties…"
              className="w-full rounded-lg border border-border/70 bg-background/60 pl-8 pr-7 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {availableKinds.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              <FilterChip
                label="All kinds"
                active={kindFilter === 'all'}
                onClick={() => setKindFilter('all')}
              />
              {availableKinds.map((kId) => (
                <FilterChip
                  key={kId}
                  label={kindNameFor(kId)}
                  active={kindFilter === kId}
                  onClick={() => setKindFilter(kId)}
                />
              ))}
            </div>
          )}

          {manifest.groupBy && groupOptions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1 border-l border-border/60 pl-2">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-0.5">
                {manifest.groupBy}:
              </span>
              <FilterChip
                label="All"
                active={groupFilter === 'all'}
                onClick={() => setGroupFilter('all')}
              />
              {groupOptions.map((opt) => (
                <FilterChip
                  key={opt}
                  label={opt}
                  active={groupFilter === opt}
                  onClick={() => setGroupFilter(opt)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table Body */}
      <div className="flex-1 min-h-0 overflow-auto scrollbar-ember">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground italic">
            No entries match the current filters.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-card/90 backdrop-blur-md border-b border-border/80">
              <tr>
                {columns.map((col) => {
                  const isSorted = sortBy === col;
                  return (
                    <th key={col} className="px-3 py-2 font-medium text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className="inline-flex items-center gap-1 uppercase tracking-wider text-[10px] hover:text-foreground transition-colors"
                      >
                        <span>{col}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-primary" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-primary" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filtered.map((entry) => {
                const key = `${entry.type}/${entry.id}`;
                const active = key === selectionKey;
                return (
                  <tr
                    key={key}
                    onClick={() => onSelect?.(key)}
                    data-testid={`table-row-${key}`}
                    className={cn(
                      'cursor-pointer transition-colors',
                      active
                        ? 'bg-primary/15 text-foreground'
                        : 'hover:bg-muted/45 text-foreground/90',
                    )}
                  >
                    {columns.map((col) => {
                      const raw = readEntryField(entry, col);
                      return (
                        <td key={col} className="px-3 py-2 align-middle">
                          <CellValue col={col} value={raw} entry={entry} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
        active
          ? 'active-theme-pill font-semibold'
          : 'border-border/70 bg-background/50 text-muted-foreground hover:text-foreground hover:bg-muted/50',
      )}
    >
      {label}
    </button>
  );
}

function CellValue({
  col,
  value,
  entry,
}: {
  col: string;
  value: unknown;
  entry: DumpEntry;
}) {
  if (col === 'name') {
    return (
      <div className="min-w-[160px]">
        <div className="font-medium text-foreground">{entry.name || entry.id}</div>
        <div className="font-mono text-[10px] text-muted-foreground">
          @{entry.type}/{entry.id}
        </div>
      </div>
    );
  }

  if (col === 'tags' || Array.isArray(value)) {
    const items = Array.isArray(value) ? value.map(String) : [];
    if (items.length === 0) {
      return <span className="text-muted-foreground/40">—</span>;
    }
    return (
      <div className="flex flex-wrap gap-1">
        {items.map((item) => (
          <span
            key={item}
            className="rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
          >
            #{item}
          </span>
        ))}
      </div>
    );
  }

  const text = formatFieldValue(value);
  if (!text) {
    return <span className="text-muted-foreground/40">—</span>;
  }

  if (BADGE_COLUMNS.has(col.toLowerCase())) {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
          badgeTone(col.toLowerCase(), text),
        )}
      >
        {text}
      </span>
    );
  }

  return <span className="text-foreground/85">{text}</span>;
}
