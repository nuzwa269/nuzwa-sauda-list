import { useState } from 'react';
import type { Category, Item, PackSize, Unit } from '../lib/types';
import { CATEGORIES, PACK_SIZES, UNITS } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { parsePrice, parseQuantity, formatQty, isDecimalUnit } from '../lib/quantity';
import { priceErrorText, qtyErrorText, unitLabel } from '../lib/i18n';
import { newId } from '../lib/id';
import { ConfirmDialog, Modal } from './ui';

interface Props {
  s: Strings;
  item: Item | null;
  onSave: (item: Item) => Promise<void> | void;
  onDelete?: (item: Item) => void;
  onClose: () => void;
}

type Errors = Partial<Record<'name' | 'required' | 'atHome' | 'price', string>>;

export function ItemForm({ s, item, onSave, onDelete, onClose }: Props) {
  const [nameUr, setNameUr] = useState(item?.nameUr ?? '');
  const [nameEn, setNameEn] = useState(item?.nameEn ?? '');
  const [category, setCategory] = useState<Category>(item?.category ?? 'ration');
  const [unit, setUnit] = useState<Unit>(item?.unit ?? 'kg');
  const [required, setRequired] = useState(item ? formatQty(item.required) : '');
  const [atHome, setAtHome] = useState(item ? formatQty(item.atHome) : '0');
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : '');
  const [purchased, setPurchased] = useState(item?.purchased ?? false);
  const [packSize, setPackSize] = useState<PackSize | ''>(item?.packSize ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [pendingUnit, setPendingUnit] = useState<Unit | null>(null);
  const [saving, setSaving] = useState(false);

  const hasValues = () => {
    const nz = (v: string) => v.trim() !== '' && Number(v) !== 0;
    return nz(required) || nz(atHome) || price.trim() !== '';
  };

  const applyUnit = (u: Unit, reset: boolean) => {
    setUnit(u);
    if (reset) {
      setRequired('');
      setAtHome('0');
      setPrice('');
    }
    setErrors({});
  };

  const onUnitChange = (u: Unit) => {
    if (u === unit) return;
    if (hasValues()) setPendingUnit(u);
    else applyUnit(u, false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const ur = nameUr.trim();
    const en = nameEn.trim();
    if (!ur && !en) errs.name = s.errors.nameRequired;
    else if (ur.length > 60 || en.length > 60) errs.name = s.errors.nameTooLong;
    const rq = parseQuantity(required, unit);
    if (!rq.ok) errs.required = qtyErrorText(s, rq.error);
    const ah = parseQuantity(atHome.trim() === '' ? '0' : atHome, unit);
    if (!ah.ok) errs.atHome = qtyErrorText(s, ah.error);
    const pr = parsePrice(price);
    if (!pr.ok) errs.price = priceErrorText(s, pr.error);
    setErrors(errs);
    if (Object.keys(errs).length > 0 || !rq.ok || !ah.ok || !pr.ok) return;
    setSaving(true);
    try {
      await onSave({
        id: item?.id ?? newId(),
        nameUr: ur,
        nameEn: en,
        category,
        unit,
        required: rq.value,
        atHome: ah.value,
        price: pr.value,
        purchased,
        ...(unit === 'packet' && packSize ? { packSize } : {}),
      });
    } finally {
      setSaving(false);
    }
  };

  const unitName = unitLabel(s, { unit, packSize: packSize || undefined });
  const qtyMode = isDecimalUnit(unit) ? 'decimal' : 'numeric';

  return (
    <Modal title={item ? s.editItem : s.addItem} onClose={onClose} labelledBy="item-form-title">
      <form onSubmit={submit} noValidate className="form" data-testid="item-form">
        <div className="field">
          <label htmlFor="f-name-ur">{s.nameUr}</label>
          <input id="f-name-ur" dir="rtl" lang="ur" value={nameUr} onChange={(e) => setNameUr(e.target.value)} autoComplete="off" maxLength={80} />
        </div>
        <div className="field">
          <label htmlFor="f-name-en">{s.nameEn}</label>
          <input id="f-name-en" dir="ltr" lang="en" value={nameEn} onChange={(e) => setNameEn(e.target.value)} autoComplete="off" maxLength={80} />
          <small className={errors.name ? 'error' : 'hint'} role={errors.name ? 'alert' : undefined}>
            {errors.name ?? s.nameHint}
          </small>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="f-cat">{s.category}</label>
            <select id="f-cat" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {s.categories[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-unit">{s.unit}</label>
            <select id="f-unit" value={unit} onChange={(e) => onUnitChange(e.target.value as Unit)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {s.units[u]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {unit === 'packet' && (
          <fieldset className="field seg" data-testid="pack-size">
            <legend>{s.packSize}</legend>
            <div className="seg-row">
              {(['', ...PACK_SIZES] as const).map((p) => (
                <label key={p || 'any'} className={`seg-opt${packSize === p ? ' is-on' : ''}`}>
                  <input type="radio" name="pack-size" value={p} checked={packSize === p} onChange={() => setPackSize(p)} />
                  <span>{p ? s.packSizes[p] : s.packSizeAny}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <small className="hint">{s.unitHint[unit]}</small>
        <div className="field-row">
          <div className="field">
            <label htmlFor="f-required">
              {s.required} ({unitName})
            </label>
            <input id="f-required" className="num-input" dir="ltr" inputMode={qtyMode} value={required} onChange={(e) => setRequired(e.target.value)} aria-invalid={!!errors.required} />
            {errors.required && (
              <small className="error" role="alert">
                {errors.required}
              </small>
            )}
          </div>
          <div className="field">
            <label htmlFor="f-athome">
              {s.atHome} ({unitName})
            </label>
            <input id="f-athome" className="num-input" dir="ltr" inputMode={qtyMode} value={atHome} onChange={(e) => setAtHome(e.target.value)} aria-invalid={!!errors.atHome} />
            {errors.atHome && (
              <small className="error" role="alert">
                {errors.atHome}
              </small>
            )}
          </div>
        </div>
        <div className="field">
          <label htmlFor="f-price">{s.pricePer(unitName)}</label>
          <input id="f-price" className="num-input" dir="ltr" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="—" aria-invalid={!!errors.price} />
          <small className={errors.price ? 'error' : 'hint'} role={errors.price ? 'alert' : undefined}>
            {errors.price ?? s.priceOptional}
          </small>
        </div>
        <label className="check-line">
          <input type="checkbox" checked={purchased} onChange={(e) => setPurchased(e.target.checked)} />
          <span>{s.markPurchased}</span>
        </label>
        <div className="btn-row">
          {item && onDelete && (
            <button type="button" className="btn btn-danger-outline" onClick={() => onDelete(item)}>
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
      {pendingUnit && (
        <ConfirmDialog
          title={s.unitChangeTitle}
          body={s.unitChangeBody}
          confirmText={s.unitChangeYes}
          cancelText={s.cancel}
          onConfirm={() => {
            applyUnit(pendingUnit, true);
            setPendingUnit(null);
          }}
          onCancel={() => setPendingUnit(null)}
        />
      )}
    </Modal>
  );
}
