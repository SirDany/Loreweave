import { addRecentSaga } from '../lib/desktop';
import type { DumpPayload } from '../lib/lw.js';
import type { AppState } from '../state/useApp.js';
import { ComposeLensDialog } from '../views/ComposeLensDialog.js';
import { ExportDialog } from '../views/ExportDialog.js';
import { HarvestDialog } from '../views/HarvestDialog.js';
import { ImportDialog } from '../views/ImportDialog.js';
import { NewChapterDialog } from '../views/NewChapterDialog.js';
import { NewEntryDialog, type NewEntryKind } from '../views/NewEntryDialog.js';
import { RenameDialog } from '../views/RenameDialog.js';
import { RulesDialog } from '../views/RulesDialog.js';
import { SearchPanel } from '../views/SearchPanel.js';
import { SettingsDialog } from '../views/SettingsDialog.js';

interface DialogsProps {
  app: AppState;
  data: DumpPayload | null;
}

/**
 * Renders whichever dialogs are currently open. Centralizing them
 * here keeps `Shell.tsx` short and makes their open/close wiring
 * uniform.
 */
export function Dialogs({ app, data }: DialogsProps) {
  const {
    saga,
    selectSaga,
    dialogs,
    closeDialog,
    pendingRename,
    setPendingRename,
    pendingNew,
    setPendingNew,
    handleJump,
  } = app;

  return (
    <>
      {pendingRename && (
        <RenameDialog
          sagaPath={saga.sagaPath}
          type={pendingRename.type}
          id={pendingRename.id}
          name={pendingRename.name}
          onClose={() => setPendingRename(null)}
          onRenamed={() => {
            setPendingRename(null);
            void saga.reload();
          }}
        />
      )}

      {dialogs.exporting && data && (
        <ExportDialog
          sagaPath={saga.sagaPath}
          data={data}
          onClose={() => closeDialog('exporting')}
        />
      )}

      {dialogs.importing && (
        <ImportDialog
          onClose={() => closeDialog('importing')}
          onImported={(target) => {
            selectSaga(target);
          }}
        />
      )}

      {dialogs.harvesting && (
        <HarvestDialog
          sagaPath={saga.sagaPath}
          onClose={() => closeDialog('harvesting')}
          onHarvested={() => {
            void saga.reload();
          }}
          onOpenAssistant={(prompt) => {
            app.openAssistant({ prompt });
            closeDialog('harvesting');
          }}
        />
      )}

      {dialogs.searching && (
        <SearchPanel
          sagaPath={saga.sagaPath}
          onClose={() => closeDialog('searching')}
          onJump={(loc) => {
            handleJump(loc);
            closeDialog('searching');
          }}
        />
      )}

      {dialogs.settings && (
        <SettingsDialog
          currentSagaPath={saga.noSagas ? '' : saga.sagaPath}
          onPickSaga={(p) => {
            selectSaga(p);
            void addRecentSaga(p);
          }}
          onResetDefaultSaga={() => saga.resetToDefaultSaga()}
          onClearSaga={() => saga.clearSaga()}
          onClose={() => closeDialog('settings')}
        />
      )}

      {dialogs.rules && (
        <RulesDialog
          sagaPath={saga.sagaPath}
          onClose={() => closeDialog('rules')}
        />
      )}

      {dialogs.composing && (
        <ComposeLensDialog
          sagaPath={saga.sagaPath}
          kinds={saga.kinds}
          onClose={() => closeDialog('composing')}
          onCreated={() => {
            void saga.reload();
            closeDialog('composing');
          }}
        />
      )}

      {pendingNew && pendingNew.kind === 'codex' && (
        <NewEntryDialog
          sagaPath={saga.sagaPath}
          kind={pendingNew.type as NewEntryKind}
          kinds={saga.kinds}
          allowedKinds={pendingNew.allowedKinds}
          onClose={() => setPendingNew(null)}
          onCreated={(_relPath, key) => {
            void saga.reload();
            if (key) {
              app.setSelection({ kind: 'entry', key });
            }
            setPendingNew(null);
          }}
        />
      )}
      {pendingNew && pendingNew.kind === 'term' && (
        <NewEntryDialog
          sagaPath={saga.sagaPath}
          kind="term"
          kinds={saga.kinds}
          onClose={() => setPendingNew(null)}
          onCreated={(_relPath, key) => {
            void saga.reload();
            if (key) app.setSelection({ kind: 'entry', key });
            setPendingNew(null);
          }}
        />
      )}
      {pendingNew && pendingNew.kind === 'sigil' && (
        <NewEntryDialog
          sagaPath={saga.sagaPath}
          kind="sigil"
          kinds={saga.kinds}
          onClose={() => setPendingNew(null)}
          onCreated={(_relPath, key) => {
            void saga.reload();
            if (key) app.setSelection({ kind: 'entry', key });
            setPendingNew(null);
          }}
        />
      )}
      {pendingNew && pendingNew.kind === 'chapter' && data && (
        <NewChapterDialog
          sagaPath={saga.sagaPath}
          data={data}
          initialTome={pendingNew.tome}
          onClose={() => setPendingNew(null)}
          onCreated={({ tome, slug }) => {
            void saga.reload();
            handleJump({ kind: 'chapter', key: `${tome}::${slug}` });
            setPendingNew(null);
          }}
        />
      )}
    </>
  );
}
