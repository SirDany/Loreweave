import {
  Archive,
  Bookmark,
  BookOpen,
  CheckSquare,
  Compass,
  Database,
  FileText,
  FolderKanban,
  GitBranch,
  Inbox,
  KanbanSquare,
  Layers,
  LayoutGrid,
  Library,
  Lightbulb,
  List,
  Network,
  ShieldAlert,
  Sparkles,
  StickyNote,
  Table,
  Tags,
  Waypoints,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { DumpEntry, DumpPayload } from '../lib/lw.js';
import { filterLensEntries } from '../loom/contrib/lens-utils.js';
import type { LensManifest } from '../loom/manifest.js';
import { getLensManifest, listLensManifests } from '../loom/registry.js';
import type { Section } from './types.js';

export interface SectionMeta {
  id: Section;
  label: string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
}

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  Archive,
  Bookmark,
  BookOpen,
  CheckSquare,
  Compass,
  Database,
  FileText,
  FolderKanban,
  GitBranch,
  Inbox,
  KanbanSquare,
  Layers,
  LayoutGrid,
  Library,
  Lightbulb,
  List,
  Network,
  ShieldAlert,
  Sparkles,
  StickyNote,
  Table,
  Tags,
  Waypoints,
};

/**
 * Hardcoded fallback ordering for built-in lenses. Saga-defined lenses
 * append after built-ins in registration order unless `order` is set.
 */
const BUILTIN_ORDER = [
  'story',
  'codex',
  'lexicon',
  'sigils',
  'threads',
  'traces',
  'constellation',
  'integrity',
  'versions',
];

function manifestToSection(m: LensManifest): SectionMeta {
  const icon =
    (m.icon ? ICON_MAP[m.icon] : undefined) ?? Library;
  return {
    id: m.id,
    label: m.name,
    hint: m.description ?? '',
    icon,
  };
}

/**
 * Active Grimoire sections — derived from the Loom's Lens manifest
 * registry. Filters out `hidden: true` lenses (falling back to the first
 * manifest if everything were hidden) and sorts by `order` when provided.
 */
export function getSections(): SectionMeta[] {
  const all = listLensManifests();
  const visible = all.filter((m) => !m.hidden);
  const pool = visible.length > 0 ? visible : all;

  const builtinRank = new Map<string, number>();
  BUILTIN_ORDER.forEach((id, idx) => {
    builtinRank.set(id, (idx + 1) * 10);
  });

  const ranked = pool.map((m, idx) => ({
    manifest: m,
    order: m.order ?? builtinRank.get(m.id) ?? 100 + idx,
    idx,
  }));
  ranked.sort((a, b) => a.order - b.order || a.idx - b.idx);
  return ranked.map((r) => manifestToSection(r.manifest));
}

/**
 * Backwards-compat: a synchronous snapshot of the current sections,
 * computed once at module evaluation. Most callers should prefer
 * `getSections()` so newly-registered Lenses are reflected.
 */
export const SECTIONS: SectionMeta[] = getSections();

/** Live item count badge shown for built-in and custom Grimoire/Header sections. */
export function getSectionCount(
  id: Section,
  data: DumpPayload,
  visibleEntries: DumpEntry[],
): number | null {
  switch (id) {
    case 'story':
      return data.tomes.reduce((acc, t) => acc + t.chapters.length, 0);
    case 'codex':
      return visibleEntries.filter(
        (e) => e.type !== 'term' && e.type !== 'sigil',
      ).length;
    case 'lexicon':
      return visibleEntries.filter((e) => e.type === 'term').length;
    case 'sigils':
      return visibleEntries.filter((e) => e.type === 'sigil').length;
    case 'threads':
      return data.threads.length;
    case 'traces':
      return data.traces.length;
    case 'constellation':
      return data.entries.length;
    case 'integrity':
      return data.diagnostics.length;
    case 'versions':
      return null;
    default: {
      const m = getLensManifest(id);
      if (!m) return null;
      return filterLensEntries(visibleEntries, m).length;
    }
  }
}
