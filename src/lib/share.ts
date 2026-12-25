import type { Lang, MonthList } from './types';
import { CATEGORIES } from './types';
import { STRINGS, itemName, unitLabel } from './i18n';
import { inView, toBuy } from './calc';
import { formatQty } from './quantity';
import { monthLabel } from './months';

/** Plain-text "To buy" list, suitable for WhatsApp/SMS. */
export function shareText(month: MonthList, lang: Lang, name = ''): string {
  const s = STRINGS[lang];
  const items = month.items.filter((it) => inView(it, 'toBuy'));
  const lines: string[] = [`🛒 ${s.listTitle(monthLabel(month.id, lang), name)}`];
  for (const cat of CATEGORIES) {
    const group = items.filter((it) => it.category === cat);
    if (group.length === 0) continue;
    lines.push('', `*${s.categories[cat]}*`);
    for (const it of group) {
      lines.push(`☐ ${itemName(it, lang)} — ${formatQty(toBuy(it))} ${unitLabel(s, it)}`);
    }
  }
  return lines.join('\n');
}
