import type { Item, Lang } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { itemName, secondaryName, unitLabel } from '../lib/i18n';
import { formatPaisa, formatPrice, lineEstimatePaisa, toBuy } from '../lib/calc';
import { formatQty, toMilli } from '../lib/quantity';
import { Num } from './ui';

export function ItemRow({
  item,
  s,
  lang,
  onToggle,
  onEdit,
}: {
  item: Item;
  s: Strings;
  lang: Lang;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const name = itemName(item, lang);
  const sec = secondaryName(item, lang);
  const buy = toBuy(item);
  const unit = unitLabel(s, item);
  const line = lineEstimatePaisa(item);
  const notSet = item.required === 0 && item.atHome === 0;
  return (
    <li className={`item${item.purchased ? ' is-bought' : ''}${toMilli(buy) === 0 ? ' is-zero' : ''}`} data-testid="item-row" data-item-id={item.id}>
      <label className="tick">
        <input type="checkbox" checked={item.purchased} onChange={onToggle} aria-label={`${s.purchased}: ${name}`} />
        <span aria-hidden="true" className="tick-box" />
      </label>
      <button type="button" className="item-main" onClick={onEdit} aria-label={`${s.editItem}: ${name}`}>
        <span className="item-name">
          {name}
          {sec && (
            <span className="item-sec" lang={lang === 'ur' ? 'en' : 'ur'}>
              {' '}
              ({sec})
            </span>
          )}
        </span>
        <span className="item-qty">
          {notSet ? (
            <span className="muted">{s.qtyNotSet}</span>
          ) : (
            <>
              <strong data-testid="to-buy">
                <Num>{formatQty(buy)}</Num> {unit}
              </strong>
              <span className="muted">
                {' · '}
                {s.required} <Num>{formatQty(item.required)}</Num> · {s.atHome} <Num>{formatQty(item.atHome)}</Num>
              </span>
            </>
          )}
        </span>
        {item.price !== null && (
          <span className="item-price muted">
            {s.pricePer(unit).replace(/\s*\((روپے|Rs)\)/, '')}: <Num>{formatPrice(item.price)}</Num>
            {toMilli(buy) > 0 && line !== null && (
              <>
                {' → '}
                <strong data-testid="line-amount">{s.money(formatPaisa(line))}</strong>
              </>
            )}
          </span>
        )}
      </button>
    </li>
  );
}
