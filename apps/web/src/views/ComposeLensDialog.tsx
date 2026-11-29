import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { lwWrite } from '../lib/lw.js';
import type { KindInfo } from '../lib/lw.js';
import { listLenses } from '../loom/registry.js';

interface Props {
  sagaPath: string;
  kinds: KindInfo[];
  onClose: () => void;
  /** Called after a successful write so the host can reload the Saga. */
  onCreated: () => void;
}

/**
 * Compose Lens dialog. Lets the writer scaffold a saga-defined lens
 * manifest at `<saga>/.loreweave/lenses/<id>.yaml`. The manifest is
 * picked up live by the next `useSaga.reload()` and registered into
 * the Loom — saga-defined lenses then appear in the Shelf.
 *
 * The dialog deliberately exposes only the manifest fields a writer
 * is likely to need (id, name, renderer, kinds, status filter, group
 * by, sort by, editable). Power users can hand-edit the YAML for
 * anything more exotic.
 */
export function ComposeLensDialog({ sagaPath, kinds, onClose, onCreated }: Props) {
  const renderers = useMemo(() => listLenses(), []);
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [renderer, setRenderer] = useState(renderers[0]?.id ?? 'list');
  const [selectedKinds, setSelectedKinds] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | 'draft' | 'canon'>('');
  const [groupBy, setGroupBy] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [fieldsText, setFieldsText] = useState('');
  const [editable, setEditable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const idValid = /^[a-z][a-z0-9-]*$/.test(id);
  const canSave = idValid && name.trim().length > 0 && renderer.length > 0;
  const parsedFields = fieldsText
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);

  const yaml = buildYaml({
    id,
    name: name.trim(),
    description: description.trim(),
    renderer,
    kinds: selectedKinds,
    statusFilter,
    groupBy: groupBy.trim(),
    sortBy: sortBy.trim(),
    fields: parsedFields,
    editable,
  });

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    setErr(null);
    try {
      await lwWrite(sagaPath, `.loreweave/lenses/${id}.yaml`, yaml + '\n');
      onCreated();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleKind = (kindId: string) => {
    setSelectedKinds((prev) =>
      prev.includes(kindId) ? prev.filter((k) => k !== kindId) : [...prev, kindId],
    );
  };

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-hidden bg-card/95 border border-border/80 rounded-2xl shadow-2xl flex flex-col backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-6 py-4 border-b border-border/70 bg-muted/20 flex items-center gap-3">
          <div className="flex-1">
            <div className="text-[11px] font-mono text-muted-foreground">
              .loreweave/lenses/{id || '<id>'}.yaml
            </div>
            <div className="text-base font-semibold tracking-tight text-foreground">Compose Lens</div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-sm p-1 rounded-md hover:bg-muted transition-colors"
          >
            ✕
          </button>
        </header>

        <div className="p-6 space-y-4 text-sm overflow-y-auto scrollbar-ember flex-1">
          <Field
            label="id"
            hint="kebab-case; matches the filename stem"
          >
            <input
              autoFocus
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="character-kanban"
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
            />
            {id && !idValid ? (
              <div className="text-xs text-destructive mt-1 font-mono">
                id must be kebab-case (start with a letter, lowercase, no spaces).
              </div>
            ) : null}
          </Field>

          <Field label="name" hint="shown in the Shelf">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Character Kanban"
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
            />
          </Field>

          <Field label="description" hint="optional one-liner">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of this view"
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
            />
          </Field>

          <Field label="renderer" hint="picks a registered Loom renderer">
            <select
              value={renderer}
              onChange={(e) => setRenderer(e.target.value)}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
            >
              {renderers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.name}
                </option>
              ))}
            </select>
            {renderers.find((r) => r.id === renderer)?.description ? (
              <div className="text-xs text-muted-foreground mt-1">
                {renderers.find((r) => r.id === renderer)?.description}
              </div>
            ) : null}
          </Field>

          <Field label="kinds" hint="restrict to one or more Kind ids (empty = all)">
            <div className="flex flex-wrap gap-2">
              {kinds.length === 0 ? (
                <div className="text-xs text-muted-foreground">
                  No Kind catalog loaded.
                </div>
              ) : null}
              {kinds.map((k) => {
                const on = selectedKinds.includes(k.id);
                return (
                  <button
                    type="button"
                    key={k.id}
                    onClick={() => toggleKind(k.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-mono transition-colors ${
                      on
                        ? 'border-primary/60 bg-primary/20 text-primary font-medium'
                        : 'border-border/80 hover:bg-muted text-muted-foreground'
                    }`}
                  >
                    {k.id}
                  </button>
                );
              })}
            </div>
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="filter.status">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as '' | 'draft' | 'canon')
                }
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
              >
                <option value="">(any)</option>
                <option value="draft">draft</option>
                <option value="canon">canon</option>
              </select>
            </Field>

            <Field label="groupBy" hint="property name">
              <input
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                placeholder="status"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
              />
            </Field>

            <Field label="sortBy" hint="property name">
              <input
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                placeholder="name"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
              />
            </Field>

            <Field label="fields" hint="comma-separated columns/badges">
              <input
                value={fieldsText}
                onChange={(e) => setFieldsText(e.target.value)}
                placeholder="name, type, status, tags"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none transition-colors"
              />
            </Field>

            <Field label="editable" hint="enables drag-and-drop on supported renderers">
              <label className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  checked={editable}
                  onChange={(e) => setEditable(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span className="text-xs text-muted-foreground">
                  Allow renderers to mutate entries via drop.
                </span>
              </label>
            </Field>
          </div>

          <Field label="preview" hint="written verbatim to the lens file">
            <pre className="rounded-xl border border-border/80 bg-background/80 p-3 text-xs font-mono whitespace-pre-wrap">
              {yaml}
            </pre>
          </Field>

          {err && (
            <div className="text-rose-400 text-xs whitespace-pre-wrap font-mono p-3 bg-rose-500/10 rounded-lg border border-rose-500/30">{err}</div>
          )}
        </div>

        <footer className="px-6 py-3.5 border-t border-border/70 bg-muted/20 flex justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-border text-foreground hover:bg-muted text-xs font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => void save()}
            disabled={!canSave || saving}
            className="px-4 py-1.5 rounded-lg border border-primary/50 bg-primary/20 text-primary font-medium hover:bg-primary/30 disabled:opacity-40 text-xs transition-colors shadow-sm"
          >
            {saving ? 'Saving…' : 'Create lens'}
          </button>
        </footer>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="text-xs text-muted-foreground mb-1">
        {label}
        {hint && <span className="text-muted-foreground/70"> · {hint}</span>}
      </div>
      {children}
    </label>
  );
}

export interface ComposeLensInput {
  id: string;
  name: string;
  description: string;
  renderer: string;
  kinds: string[];
  statusFilter: '' | 'draft' | 'canon';
  groupBy: string;
  sortBy: string;
  fields?: string[];
  editable: boolean;
}

/**
 * Build the YAML body for a saga-defined lens manifest. Pure helper
 * exported for unit testing.
 */
export function buildYaml(input: ComposeLensInput): string {
  const out: string[] = [];
  out.push(`id: ${input.id || '<id>'}`);
  out.push(`name: ${yamlString(input.name || '<name>')}`);
  if (input.description) out.push(`description: ${yamlString(input.description)}`);
  out.push(`renderer: ${input.renderer || 'list'}`);
  if (input.kinds.length > 0) {
    out.push('kinds:');
    for (const k of input.kinds) out.push(`  - ${k}`);
  }
  if (input.statusFilter) {
    out.push('filter:');
    out.push(`  status: ${input.statusFilter}`);
  }
  if (input.groupBy) out.push(`groupBy: ${input.groupBy}`);
  if (input.sortBy) out.push(`sortBy: ${input.sortBy}`);
  if (input.fields && input.fields.length > 0) {
    out.push('fields:');
    for (const f of input.fields) out.push(`  - ${f}`);
  }
  if (input.editable) out.push('editable: true');
  return out.join('\n');
}

/**
 * Minimal YAML-string quoter. Only quotes when needed (whitespace,
 * leading special char, or otherwise ambiguous tokens). Sufficient
 * for the small free-text fields exposed in this dialog.
 */
function yamlString(s: string): string {
  if (!s) return '""';
  if (/^[A-Za-z0-9 _\-.]+$/.test(s) && !/^(true|false|null|yes|no)$/i.test(s)) {
    return s;
  }
  return JSON.stringify(s);
}
