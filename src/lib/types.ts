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
  /** "YYYY-MM" */
  id: string;
  items: Item[];
  createdAt: string;
  updatedAt: string;
}

export const SCHEMA_VERSION = 1;

export interface BackupFile {
  app: 'nuzwa-sauda-list';
  schemaVersion: number;
  exportedAt: string;
  months: MonthList[];
}
