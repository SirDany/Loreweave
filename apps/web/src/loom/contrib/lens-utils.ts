/**
 * Shared pure helpers for Loom Lens renderers (filtering, field lookup,
 * formatting). Kept React-free so renderers and `sections.ts` share one
 * source of truth.
 */
import type { DumpEntry } from '../../lib/lw.js';
import type { LensManifest } from '../manifest.js';

/**
 * Filter `entries` according to a Lens manifest's `kinds` and `filter` rules.
 */
export function filterLensEntries(
  entries: DumpEntry[],
  manifest: Pick<LensManifest, 'kinds' | 'filter'>,
): DumpEntry[] {
  return entries.filter((e) => {
    if (manifest.kinds && manifest.kinds.length > 0) {
      if (!manifest.kinds.includes(e.type)) return false;
    }
    if (manifest.filter?.status && e.status !== manifest.filter.status) {
      return false;
    }
    if (manifest.filter?.tags && manifest.filter.tags.length > 0) {
      if (!manifest.filter.tags.some((t) => e.tags.includes(t))) return false;
    }
    if (manifest.filter?.inherits && manifest.filter.inherits.length > 0) {
      if (!manifest.filter.inherits.some((s) => e.inherits.includes(s))) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Extract a compact single-line summary snippet from a markdown entry body.
 * Skips blank lines, horizontal rules, and pure heading lines when prose/list
 * content follows, strips common markdown markers, and truncates cleanly.
 */
export function summarizeEntryBody(body: string, maxLen = 120): string {
  if (!body) return '';
  const lines = body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^[-*_]{3,}$/.test(line));

  if (lines.length === 0) return '';

  const nonHeading = lines.find((line) => !/^#{1,6}\s+/.test(line));
  const chosen = (nonHeading ?? lines[0]!)
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-*+]\s+\[[ xX]\]\s+/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();

  if (chosen.length <= maxLen) return chosen;
  return chosen.slice(0, Math.max(0, maxLen - 1)).trimEnd() + '…';
}

/**
 * Resolve a field or property value from a `DumpEntry`. Checks typed
 * top-level fields first, then raw `frontmatter`, then resolved `properties`.
 * Supports computed `summary` / `preview` snippets when not explicitly set.
 */
export function readEntryField(entry: DumpEntry, field: string): unknown {
  switch (field) {
    case 'name':
      return entry.name;
    case 'id':
      return entry.id;
    case 'type':
      return entry.type;
    case 'status':
      return entry.status;
    case 'tags':
      return entry.tags;
    case 'inherits':
      return entry.inherits;
    case 'aliases':
      return entry.aliases;
    case 'relPath':
      return entry.relPath;
    default:
      break;
  }
  if (entry.frontmatter && field in entry.frontmatter) {
    return entry.frontmatter[field];
  }
  if (entry.properties && field in entry.properties) {
    return entry.properties[field];
  }
  if (field === 'summary' || field === 'preview') {
    return summarizeEntryBody(entry.body);
  }
  return undefined;
}

/**
 * Render an arbitrary field value as a compact string for sorting, search,
 * or table display.
 */
export function formatFieldValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) return value.map((v) => String(v)).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
