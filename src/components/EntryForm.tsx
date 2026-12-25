import { useState } from 'react';
import type { AccountEntry } from '../lib/types';
import { ENTRY_KINDS } from '../lib/types';
import { priceErrorText, type Strings } from '../lib/i18n';
import { isDateId, MAX_DATE, MAX_ENTRY_TEXT, MIN_DATE, parseAmount } from '../lib/accounts';
import { newId } from '../lib/id';
import { Modal } from './ui';

/** Adds or edits one income or expense entry. */
export function EntryForm({
  s,
  entry,
  defaultDate,
  onSave,
  onDelete,
  onClose,
}: {
  s: Strings;
  entry: AccountEntry | null;
  defaultDate: string;
  onSave: (entry: AccountEntry) => Promise<void>;
  onDelete: (entry: AccountEntry) => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState(entry?.kind ?? 'out');
  const [amount, setAmount] = useState(entry ? String(entry.paisa / 100) : '');
  const [text, setText] = useState(entry?.text ?? '');
  const [date, setDate] = useState(entry?.date ?? defaultDate);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const parsed = parseAmount(amount);
  const amountError = submitted && !parsed.ok ? (parsed.error === 'required' ? s.errors.amountRequired : parsed.error === 'invalid' ? s.errors.amountInvalid : priceErrorText(s, parsed.error)) : null;
  const dateError = submitted && !isDateId(date);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!parsed.ok || !isDateId(date)) return;
    setSaving(true);
    try {
      await onSave({ id: entry?.id ?? newId(), kind, paisa: parsed.paisa, text: text.trim(), date });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={entry ? s.editEntry : s.addEntry} onClose={onClose} labelledBy="entry-form-title">
      <form onSubmit={submit} noValidate className="form" data-testid="entry-form">
        <fieldset className="seg">
          <legend className="seg-legend">{s.entryKind}</legend>
          <div className="seg-row">
            {ENTRY_KINDS.map((k) => (
              <label key={k} className={`seg-opt${kind === k ? ' is-on' : ''}`} data-testid={`kind-${k}`}>
                <input type="radio" name="entry-kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
                <span>{s.entryKinds[k]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="e-amount">{s.entryAmount}</label>
          <input id="e-amount" dir="ltr" className="num-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} maxLength={20} autoComplete="off" aria-invalid={amountError !== null} />
          {amountError && (
            <small className="error" role="alert">
              {amountError}
            </small>
          )}
        </div>
        <div className="field">
          <label htmlFor="e-text">{s.entryTextLabel}</label>
          <input id="e-text" dir={text ? 'auto' : undefined} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_ENTRY_TEXT} placeholder={s.entryTextPlaceholder[kind]} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="e-date">{s.entryDate}</label>
          <input id="e-date" type="date" dir="ltr" value={date} min={MIN_DATE} max={MAX_DATE} onChange={(e) => setDate(e.target.value)} aria-invalid={dateError} />
          {dateError && (
            <small className="error" role="alert">
              {s.errors.dateInvalid}
            </small>
          )}
        </div>
        <div className="btn-row">
          {entry && (
            <button type="button" className="btn btn-danger-outline" onClick={() => onDelete(entry)}>
              {s.delete}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            {s.cancel}
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {s.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
