import type { Strings } from '../lib/i18n';
import type { Store } from '../lib/store';
import { backupDue, downloadBackup } from '../lib/backup';

/** Shown on the home page when the accounts have gone too long without a backup. */
export function BackupReminder({ store, s }: { store: Store; s: Strings }) {
  if (!backupDue(store, store.backupInfo)) return null;
  const backUp = () => {
    downloadBackup(store);
    store.markBackedUp();
  };
  return (
    <section className="note backup-reminder" data-testid="backup-reminder">
      <p>{s.backupReminder}</p>
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={backUp}>
          {s.backupNow}
        </button>
        <button type="button" className="btn" onClick={store.snoozeBackup}>
          {s.backupLater}
        </button>
      </div>
    </section>
  );
}
