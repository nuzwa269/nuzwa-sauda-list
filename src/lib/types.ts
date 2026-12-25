export type Lang = 'ur' | 'en';
export type Unit = 'kg' | 'litre' | 'piece' | 'packet';
export type Category = 'ration' | 'cleaning' | 'personal' | 'other';

export const UNITS: readonly Unit[] = ['kg', 'litre', 'piece', 'packet'];

/** Optional size for packet items. */
export type PackSize = 'small' | 'large';
export const PACK_SIZES: readonly PackSize[] = ['small', 'large'];
export const CATEGORIES: readonly Category[] = ['ration', 'cleaning', 'personal', 'other'];

export interface Item {
  id: string;
  /** Urdu name; may be empty if only the English name was given. */
  nameUr: string;
  /** English name; may be empty if only the Urdu name was given. */
  nameEn: string;
  category: Category;
  unit: Unit;
  /** Required quantity for the month, in `unit`. */
  required: number;
  /** Quantity already at home, in the same `unit`. */
  atHome: number;
  /** Price per one `unit` in PKR, or null when not entered. Never treated as 0. */
  price: number | null;
  purchased: boolean;
  /** Only for unit 'packet': small or large packet. Absent = not specified. */
  packSize?: PackSize;
}

export interface MonthList {
  /** The grocery list this month belongs to. */
  listId: string;
  /** "YYYY-MM" */
  id: string;
  items: Item[];
  createdAt: string;
  updatedAt: string;
}

export type ListType = 'sauda' | 'simple';
export const LIST_TYPES: readonly ListType[] = ['simple', 'sauda'];

interface ListBase {
  id: string;
  /** Empty = show the type's name in the current language. */
  name: string;
  createdAt: string;
  updatedAt: string;
}

/** A grocery list; its items live in one MonthList per month. */
export interface SaudaList extends ListBase {
  type: 'sauda';
}

export interface SimpleItem {
  id: string;
  text: string;
  note: string;
  done: boolean;
}

/** A plain checklist. */
export interface SimpleList extends ListBase {
  type: 'simple';
  items: SimpleItem[];
}

export type AppList = SaudaList | SimpleList;

/** Everything the user has entered; what a backup holds. */
export interface AppData {
  lists: AppList[];
  months: MonthList[];
}

/** v1: months only. v2: lists, and months that carry a listId. */
export const SCHEMA_VERSION = 2;

export interface BackupFile extends AppData {
  app: 'nuzwa-sauda-list';
  schemaVersion: number;
  exportedAt: string;
}
