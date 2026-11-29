/**
 * Reference contributed renderer: a kanban view that buckets entries
 * of one Kind into columns based on a property value (typically
 * `status`). Demonstrates the full LensProps surface: a renderer that
 * reads a Lens manifest's `groupBy` + `kinds` filter to organize the
 * canon graph.
 *
 * Phase 4 ships this in-tree under `loom/contrib/` so contributors
 * have a working reference. Phase 5 adds opt-in drag-and-drop:
 * when the manifest sets `editable: true` and the host supplies
 * `onMove`, cards become draggable and dropping on a column emits
 * the move (the host writes it back via `lwWrite`).
 */
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { DumpEntry, KindInfo } from '../../lib/lw.js';
import type { LensManifest } from '../manifest.js';
import {
  filterLensEntries,
  formatFieldValue,
  readEntryField,
} from './lens-utils.js';

export interface KanbanLensProps {
  manifest: LensManifest;
  entries: DumpEntry[];
  kinds?: KindInfo[];
  selectionKey?: string;
  onSelect?: (key: string) => void;
  /**
   * Optional drag-and-drop sink. Called when the user drops a card on
   * a different column than its current one. The host is responsible
   * for persisting the move (typically via `applyFrontmatterPatch` +
   * `lwWrite`). Ignored unless `manifest.editable` is true.
   */
  onMove?: (entry: DumpEntry, newColumn: string) => void;
  onNewEntry?: (kindId: string) => void;
}

export function KanbanLens({
  manifest,
  entries,
  kinds = [],
  selectionKey,
  onSelect,
  onMove,
  onNewEntry,
}: KanbanLensProps) {
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<string | null>(null);
  const editable = !!(manifest.editable && onMove);
  const filtered = filterLensEntries(entries, manifest);

  const groupBy = manifest.groupBy ?? 'status';
  const seedColumns = collectSeedColumns(manifest, kinds, groupBy);
  const groups = bucketEntries(filtered, groupBy, seedColumns);

  const creatableKinds =
    manifest.kinds && manifest.kinds.length > 0
      ? manifest.kinds
      : Array.from(new Set(filtered.map((e) => e.type)));
  const cardFields = (manifest.fields ?? []).filter((f) => f !== groupBy);

  return (
    <div className="flex-1 overflow-auto p-4 space-y-3 animate-panel-enter">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {manifest.name}
          </h2>
          {manifest.description && (
            <p className="text-xs text-muted-foreground">{manifest.description}</p>
          )}
        </div>
        {onNewEntry && creatableKinds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {creatableKinds.slice(0, 3).map((kId) => {
              const label = kinds.find((k) => k.id === kId)?.name ?? kId;
              return (
                <button
                  key={kId}
                  type="button"
                  onClick={() => onNewEntry(kId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/25 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New {label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div
        className="grid gap-3"
        style={{
          gridTemplateColumns: `repeat(${Math.max(groups.size, 1)}, minmax(200px, 1fr))`,
        }}
      >
        {Array.from(groups.entries()).map(([col, items]) => (
          <div
            key={col}
            className={`rounded-xl border bg-card/40 flex flex-col min-h-[220px] ${
              dropCol === col && editable
                ? 'border-primary ring-1 ring-primary'
                : 'border-border/80'
            }`}
            data-testid={`kanban-column-${col}`}
            onDragOver={(e) => {
              if (!editable) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dropCol !== col) setDropCol(col);
            }}
            onDragLeave={() => {
              if (!editable) return;
              setDropCol((c) => (c === col ? null : c));
            }}
            onDrop={(e) => {
              if (!editable || !onMove) return;
              e.preventDefault();
              const key = e.dataTransfer.getData('text/plain') || dragKey;
              setDragKey(null);
              setDropCol(null);
              if (!key) return;
              const dropped = filtered.find(
                (x) => `${x.type}/${x.id}` === key,
              );
              if (!dropped) return;
              const current = String(readGroupValue(dropped, groupBy) ?? '(unset)');
              if (current === col) return;
              onMove(dropped, col);
            }}
          >
            <header className="px-3 py-2 border-b border-border/70 text-xs uppercase tracking-wider font-medium text-muted-foreground flex items-center justify-between">
              <span>{col}</span>
              <span className="font-mono text-[10px] text-muted-foreground/80">
                {items.length}
              </span>
            </header>
            <ul className="flex-1 p-2 space-y-1.5">
              {items.map((e) => {
                const key = `${e.type}/${e.id}`;
                const active = key === selectionKey;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => onSelect?.(key)}
                      draggable={editable}
                      onDragStart={(ev) => {
                        if (!editable) return;
                        ev.dataTransfer.effectAllowed = 'move';
                        ev.dataTransfer.setData('text/plain', key);
                        setDragKey(key);
                      }}
                      onDragEnd={() => {
                        setDragKey(null);
                        setDropCol(null);
                      }}
                      data-testid={`kanban-card-${key}`}
                      className={`w-full text-left rounded-lg border border-border/60 bg-background/50 px-2.5 py-2 text-sm hover:bg-muted/60 transition-colors ${
                        active ? 'bg-accent text-accent-foreground border-primary/50' : ''
                      } ${dragKey === key ? 'opacity-50' : ''}`}
                    >
                      <div className="font-medium text-xs text-foreground">
                        {e.name || e.id}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                        @{e.type}/{e.id}
                      </div>
                      {(cardFields.length > 0 || e.tags.length > 0) && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {cardFields.map((field) => {
                            const text = formatFieldValue(readEntryField(e, field));
                            if (!text) return null;
                            return (
                              <span
                                key={field}
                                className="rounded border border-border/60 bg-card/70 px-1.5 py-0.5 text-[10px] text-muted-foreground"
                              >
                                {text}
                              </span>
                            );
                          })}
                          {e.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded border border-border/50 bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function collectSeedColumns(
  manifest: Pick<LensManifest, 'kinds'>,
  kinds: KindInfo[],
  groupBy: string,
): string[] {
  if (groupBy === 'status') return ['draft', 'canon'];
  const out: string[] = [];
  const seen = new Set<string>();
  const targetKinds =
    manifest.kinds && manifest.kinds.length > 0
      ? kinds.filter((k) => manifest.kinds!.includes(k.id))
      : kinds;
  for (const k of targetKinds) {
    const field = k.properties?.[groupBy];
    if (field?.type === 'enum' && field.options) {
      for (const opt of field.options) {
        if (!seen.has(opt)) {
          seen.add(opt);
          out.push(opt);
        }
      }
    }
  }
  return out;
}

/**
 * Pure helper exported for testing. Buckets `entries` by `groupBy`
 * (looking up first the Entry's typed field, falling back to
 * `frontmatter[groupBy]`, then `properties[groupBy]`). Entries
 * without a value land in an `(unset)` column. Optional `seedColumns`
 * pre-populates ordered empty columns for drag-and-drop targets.
 */
export function bucketEntries(
  entries: DumpEntry[],
  groupBy: string,
  seedColumns: string[] = [],
): Map<string, DumpEntry[]> {
  const out = new Map<string, DumpEntry[]>();
  for (const col of seedColumns) {
    if (!out.has(col)) out.set(col, []);
  }
  for (const e of entries) {
    const value = readGroupValue(e, groupBy);
    const key = value == null || value === '' ? '(unset)' : String(value);
    let arr = out.get(key);
    if (!arr) {
      arr = [];
      out.set(key, arr);
    }
    arr.push(e);
  }
  return out;
}

function readGroupValue(e: DumpEntry, key: string): unknown {
  return readEntryField(e, key);
}
