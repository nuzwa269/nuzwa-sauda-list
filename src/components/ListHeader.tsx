import { useState } from 'react';
import type { AppList } from '../lib/types';
import type { Strings } from '../lib/i18n';
import type { Store } from '../lib/store';
import { listName } from '../lib/lists';
import { ListForm } from './ListForm';
import { ConfirmDialog, type ToastState } from './ui';

/** Title row of an open list: its name, and the rename / delete form. */
export function ListHeader({
  store,
  list,
  s,
  showToast,
  onHome,
}: {
  store: Store;
  list: AppList;
  s: Strings;
  showToast: (t: Omit<ToastState, 'id'>) => void;
  onHome: () => void;
}) {
  const [mode, setMode] = useState<'edit' | 'delete' | null>(null);
  const name = listName(list, s);
  const fail = () => showToast({ text: s.storageError });
  const itemCount = list.type === 'simple' ? list.items.length : store.months.reduce((n, m) => (m.listId === list.id ? n + m.items.length : n), 0);

  const rename = async (_type: AppList['type'], next: string) => {
    try {
      await store.renameList(list.id, next);
      setMode(null);
      showToast({ text: s.saved });
    } catch {
      fail();
    }
  };

  const remove = async () => {
    setMode(null);
    try {
      const removed = await store.deleteList(list.id);
      onHome();
      showToast({ text: s.deleted(name), actionText: s.undo, onAction: () => void store.restoreList(removed).catch(fail) });
    } catch {
      fail();
    }
  };

  return (
    <div className="list-head">
      <h1 className="list-title" data-testid="list-title">
        {name}
      </h1>
      <button type="button" className="btn btn-small" onClick={() => setMode('edit')} data-testid="edit-list">
        {s.edit}
      </button>
      {mode === 'edit' && <ListForm s={s} list={list} onSave={rename} onDelete={() => setMode('delete')} onClose={() => setMode(null)} />}
      {mode === 'delete' && (
        <ConfirmDialog
          title={s.deleteList}
          body={s.deleteListConfirm(name, itemCount)}
          confirmText={s.deleteYes}
          cancelText={s.cancel}
          danger
          onConfirm={remove}
          onCancel={() => setMode(null)}
        />
      )}
    </div>
  );
}
