import { useState } from 'react';
import type { AppList, ListType } from '../lib/types';
import { LIST_TYPES } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { listName, MAX_LIST_NAME } from '../lib/lists';
import { Modal } from './ui';

/** Creates a list (type and name) or renames an existing one. */
export function ListForm({
  s,
  list,
  onSave,
  onDelete,
  onClose,
}: {
  s: Strings;
  list: AppList | null;
  onSave: (type: ListType, name: string) => Promise<void>;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [type, setType] = useState<ListType>(list?.type ?? 'simple');
  const [name, setName] = useState(list ? listName(list, s) : '');
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(true);
      return;
    }
    // Keep an unnamed list unnamed, so its default name still follows the app language.
    const unchanged = list && name.trim() === listName(list, s);
    setSaving(true);
    try {
      await onSave(type, unchanged ? list.name : name.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={list ? s.editList : s.newList} onClose={onClose} labelledBy="list-form-title">
      <form onSubmit={submit} noValidate className="form" data-testid="list-form">
        {!list && (
          <fieldset className="seg">
            <legend className="seg-legend">{s.listType}</legend>
            <div className="stack">
              {LIST_TYPES.map((t) => (
                <label key={t} className={`seg-opt type-opt${type === t ? ' is-on' : ''}`} data-testid={`type-${t}`}>
                  <input type="radio" name="list-type" value={t} checked={type === t} onChange={() => setType(t)} />
                  <span>{s.listTypes[t]}</span>
                  <span className="muted small">{s.listTypeHints[t]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="field">
          <label htmlFor="l-name">{s.listNameLabel}</label>
          <input id="l-name" dir={name ? 'auto' : undefined} value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_LIST_NAME} placeholder={s.listNamePlaceholder[type]} autoComplete="off" aria-invalid={error && !name.trim()} />
          {error && !name.trim() && (
            <small className="error" role="alert">
              {s.listNameRequired}
            </small>
          )}
        </div>
        <div className="btn-row">
          {list && onDelete && (
            <button type="button" className="btn btn-danger-outline" onClick={onDelete}>
              {s.deleteList}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            {s.cancel}
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {list ? s.save : s.create}
          </button>
        </div>
      </form>
    </Modal>
  );
}
