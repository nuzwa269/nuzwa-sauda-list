import { useMemo, useRef, useState } from 'react';
import type { Lang, SimpleItem, SimpleList } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { insertAt, type Store } from '../lib/store';
import { MAX_SIMPLE_NOTE, MAX_SIMPLE_TEXT, newSimpleItem, pendingItems } from '../lib/lists';
import { buildSimpleExport, simpleShareText, type SimpleScope } from '../lib/simpleExport';
import { ExportPanel } from './ExportPanel';
import { PrintSheet } from './PrintSheet';
import { SharePanel } from './SharePanel';
import { Modal, type ToastState } from './ui';

export function SimpleListPage({
  store,
  list,
  s,
  lang,
  showToast,
}: {
  store: Store;
  list: SimpleList;
  s: Strings;
  lang: Lang;
  showToast: (t: Omit<ToastState, 'id'>) => void;
}) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<SimpleItem | null>(null);
  const [scope, setScope] = useState<SimpleScope>('pending');
  const inputRef = useRef<HTMLInputElement>(null);
  const doc = useMemo(() => buildSimpleExport(list, scope, lang), [list, scope, lang]);
  const notify = (t: string) => showToast({ text: t });

  const pending = pendingItems(list);
  const done = list.items.filter((i) => i.done);

  /** Returns false when saving failed; the store has then already rolled back. */
  const change = async (fn: (items: SimpleItem[]) => SimpleItem[]): Promise<boolean> => {
    try {
      await store.updateSimpleItems(list.id, fn);
      return true;
    } catch {
      notify(s.storageError);
      return false;
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    inputRef.current?.focus();
    const value = text.trim();
    if (!value) return;
    setText('');
    if (!(await change((items) => [...items, newSimpleItem(value)]))) setText(value);
  };

  const toggle = (id: string) => void change((items) => items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));

  const save = async (item: SimpleItem) => {
    if (await change((items) => items.map((i) => (i.id === item.id ? { ...i, text: item.text, note: item.note } : i)))) setEditing(null);
  };

  const remove = async (item: SimpleItem) => {
    setEditing(null);
    const index = list.items.findIndex((i) => i.id === item.id);
    const current = list.items[index];
    if (!current) return;
    if (await change((items) => items.filter((i) => i.id !== item.id))) {
      showToast({ text: s.deleted(current.text), actionText: s.undo, onAction: () => void change((items) => insertAt(items, current, index)) });
    }
  };

  const uncheckAll = async () => {
    const ids = new Set(done.map((i) => i.id));
    const mark = (value: boolean) => change((items) => items.map((i) => (ids.has(i.id) ? { ...i, done: value } : i)));
    if (await mark(false)) showToast({ text: s.simpleUnchecked, actionText: s.undo, onAction: () => void mark(true) });
  };

  const rows = (items: SimpleItem[]) => (
    <ul className="items">
      {items.map((it) => (
        <li key={it.id} className={`item${it.done ? ' is-bought' : ''}`} data-testid="simple-row">
          <label className="tick">
            <input type="checkbox" checked={it.done} onChange={() => toggle(it.id)} aria-label={`${s.simpleDone}: ${it.text}`} />
            <span aria-hidden="true" className="tick-box" />
          </label>
          <button type="button" className="item-main" onClick={() => setEditing(it)} aria-label={`${s.editItem}: ${it.text}`}>
            <span className="item-name" dir="auto">
              {it.text}
            </span>
            {it.note && (
              <span className="item-note muted" dir="auto">
                {it.note}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <form className="quick-add" onSubmit={add}>
        <input ref={inputRef} dir={text ? 'auto' : undefined} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_SIMPLE_TEXT} placeholder={s.simpleAddLabel} aria-label={s.simpleAddLabel} autoComplete="off" enterKeyHint="done" data-testid="simple-input" />
        <button type="submit" className="btn btn-primary" data-testid="simple-add">
          {s.simpleAdd}
        </button>
      </form>

      {list.items.length === 0 && (
        <p className="empty" data-testid="empty">
          {s.simpleEmpty}
        </p>
      )}
      {pending.length > 0 && (
        <section aria-label={s.simplePending} data-testid="simple-pending">
          <h2 className="group-title">
            {s.simplePending} ({pending.length})
          </h2>
          {rows(pending)}
        </section>
      )}
      {done.length > 0 && (
        <section aria-label={s.simpleDone} data-testid="simple-done">
          <div className="group-head">
            <h2 className="group-title">
              {s.simpleDone} ({done.length})
            </h2>
            <button type="button" className="link-btn" onClick={uncheckAll}>
              {s.simpleUncheckAll}
            </button>
          </div>
          {rows(done)}
        </section>
      )}

      {list.items.length > 0 && (
        <>
          <SharePanel s={s} title={s.simpleShareTitle} emptyText={s.simpleShareEmpty} text={pending.length > 0 ? simpleShareText(list, lang) : null} notify={notify} />
          <ExportPanel
            s={s}
            scopes={[
              ['pending', s.simpleExportPending],
              ['all', s.simpleExportAll],
            ]}
            scope={scope}
            onScope={setScope}
            doc={doc}
            notify={notify}
          />
          <PrintSheet doc={doc} s={s} />
        </>
      )}

      {editing && <SimpleItemForm key={editing.id} s={s} item={editing} onSave={save} onDelete={remove} onClose={() => setEditing(null)} />}
    </>
  );
}

function SimpleItemForm({
  s,
  item,
  onSave,
  onDelete,
  onClose,
}: {
  s: Strings;
  item: SimpleItem;
  onSave: (item: SimpleItem) => void;
  onDelete: (item: SimpleItem) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(item.text);
  const [note, setNote] = useState(item.note);
  const [error, setError] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) setError(true);
    else onSave({ ...item, text: text.trim(), note: note.trim() });
  };

  return (
    <Modal title={s.editItem} onClose={onClose} labelledBy="simple-form-title">
      <form onSubmit={submit} noValidate className="form" data-testid="simple-form">
        <div className="field">
          <label htmlFor="s-text">{s.simpleText}</label>
          <input id="s-text" dir="auto" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_SIMPLE_TEXT} autoComplete="off" aria-invalid={error && !text.trim()} />
          {error && !text.trim() && (
            <small className="error" role="alert">
              {s.simpleTextRequired}
            </small>
          )}
        </div>
        <div className="field">
          <label htmlFor="s-note">{s.simpleNote}</label>
          <textarea id="s-note" dir="auto" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={MAX_SIMPLE_NOTE} />
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-danger-outline" onClick={() => onDelete(item)}>
            {s.delete}
          </button>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            {s.cancel}
          </button>
          <button type="submit" className="btn btn-primary">
            {s.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
