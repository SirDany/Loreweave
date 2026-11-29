import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import YAML from 'yaml';
import { slugify } from '../lib/helpers.js';
import { lwCreate, type KindInfo } from '../lib/lw.js';

export type NewEntryKind = string;

interface Props {
  sagaPath: string;
  kind: NewEntryKind;
  kinds?: KindInfo[];
  allowedKinds?: string[];
  onClose: () => void;
  onCreated: (relPath: string, key?: string) => void;
}

const FALLBACK_SUBDIR: Record<string, string> = {
  character: 'codex/characters',
  location: 'codex/locations',
  concept: 'codex/concepts',
  lore: 'codex/lore',
  waypoint: 'codex/waypoints',
  term: 'lexicon',
  sigil: 'sigils',
};

const FALLBACK_LABEL: Record<string, string> = {
  character: 'Character',
  location: 'Location',
  concept: 'Concept',
  lore: 'Lore',
  waypoint: 'Waypoint',
  term: 'Lexicon term',
  sigil: 'Sigil',
};

function defaultForField(type: string, def: unknown): unknown {
  if (def !== undefined) return def;
  switch (type) {
    case 'string':
      return '';
    case 'number':
      return 0;
    case 'boolean':
      return false;
    case 'list':
      return [];
    default:
      return null;
  }
}

/**
 * Dialog for scaffolding a new entry of any built-in or saga-defined Kind.
 * Resolves storage directory, echoPrefix, and required/defaulted properties
 * from the Kind catalog, writes via `/lw/create`, then notifies parent.
 */
export function NewEntryDialog({
  sagaPath,
  kind: initialKind,
  kinds = [],
  allowedKinds,
  onClose,
  onCreated,
}: Props) {
  const [selectedKind, setSelectedKind] = useState(initialKind);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const kindChoices = useMemo(() => {
    if (allowedKinds && allowedKinds.length > 1) {
      return allowedKinds;
    }
    return [];
  }, [allowedKinds]);

  const kindInfo = useMemo(
    () =>
      kinds.find(
        (k) =>
          k.id === selectedKind ||
          k.echoPrefix === selectedKind ||
          k.aliases.includes(selectedKind),
      ),
    [kinds, selectedKind],
  );

  const label = kindInfo?.name ?? FALLBACK_LABEL[selectedKind] ?? selectedKind;
  const storage =
    kindInfo?.storage ?? FALLBACK_SUBDIR[selectedKind] ?? selectedKind;
  const entryType = kindInfo?.echoPrefix ?? selectedKind;

  const id = slugify(name);
  const canSave =
    name.trim().length > 0 && /^[a-z0-9][a-z0-9-]*$/.test(id) && !saving;
  const relPath = `${storage}/${id}.md`;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setErr(null);
    try {
      const fmObj: Record<string, unknown> = {
        id,
        type: entryType,
        name: name.trim(),
      };
      if (entryType === 'term') {
        fmObj.term = name.trim();
      }
      fmObj.status = 'draft';

      if (kindInfo?.properties) {
        const props: Record<string, unknown> = {};
        for (const [propName, field] of Object.entries(kindInfo.properties)) {
          if (field.required || field.default !== undefined) {
            props[propName] = defaultForField(field.type, field.default);
          }
        }
        if (Object.keys(props).length > 0) {
          fmObj.properties = props;
        }
      }

      const fm = YAML.stringify(fmObj).trimEnd();
      const content = `---\n${fm}\n---\n\n# ${name.trim()}\n\n_(stub — fill in)_\n`;
      await lwCreate(sagaPath, relPath, content);
      onCreated(relPath, `${entryType}/${id}`);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const modal = (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center z-[100] p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-card/95 border border-border/80 rounded-2xl shadow-2xl w-[28rem] max-w-full p-5 space-y-3 backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-serif">New {label}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {kindChoices.length > 1 && (
          <label className="block space-y-1">
            <span className="label-rune">Kind</span>
            <select
              value={selectedKind}
              onChange={(e) => setSelectedKind(e.target.value)}
              className="w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
            >
              {kindChoices.map((kId) => {
                const kName =
                  kinds.find((k) => k.id === kId)?.name ??
                  FALLBACK_LABEL[kId] ??
                  kId;
                return (
                  <option key={kId} value={kId}>
                    {kName}
                  </option>
                );
              })}
            </select>
          </label>
        )}

        <label className="block space-y-1">
          <span className="label-rune">Name</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void save();
            }}
            className="w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
            placeholder={`${label} name`}
          />
        </label>
        <div className="font-mono text-[11px] text-muted-foreground">
          {id ? `→ ${relPath}` : '—'}
        </div>
        {err && (
          <div className="text-xs text-rose-400 whitespace-pre-wrap">{err}</div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!canSave}
            className="rounded bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}
