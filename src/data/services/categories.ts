import type { Database } from '../database.ts';
import { newId, now } from './util.ts';

export interface Category {
  id: string;
  name: string;
  icon: string;
  is_default: boolean;
  created_at: string;
}

type CategoryTable = 'expense_categories' | 'income_categories' | 'other_asset_categories';

const FALLBACK_ICON = '📁';

/** Operazioni comuni alle tre tabelle di categorie. */
export const createCategoryStore = (db: Database, table: CategoryTable) => {
  const list = (): Category[] => {
    // Ordinamento in JS: SQLite non sa ordinare le lettere accentate.
    const rows = db.all<Category>(`SELECT * FROM ${table}`);
    return rows.sort(
      (a, b) => Number(b.is_default) - Number(a.is_default) || a.name.localeCompare(b.name, 'it'),
    );
  };

  const findByName = (name: string): Category | undefined => {
    const wanted = name.trim().toLowerCase();
    return list().find((c) => c.name.toLowerCase() === wanted);
  };

  const create = (name: string, icon: string): Category => {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Inserisci il nome della categoria');
    const existing = findByName(trimmed);
    if (existing) throw new Error(`Esiste già una categoria "${existing.name}"`);
    const category = { id: newId(), name: trimmed, icon, is_default: false, created_at: now() };
    db.insert(table, category);
    return category;
  };

  return {
    list,
    create,
    findOrCreate: (name: string, icon = FALLBACK_ICON) => findByName(name) ?? create(name, icon),
    get(id: string): Category {
      const category = db.get<Category>(`SELECT * FROM ${table} WHERE id = ?`, id);
      if (!category) throw new Error('Categoria non trovata');
      return category;
    },
    update(id: string, updates: { name?: string; icon?: string }): void {
      const name = updates.name?.trim() || undefined;
      const existing = name && findByName(name);
      if (existing && existing.id !== id) throw new Error(`Esiste già una categoria "${existing.name}"`);
      db.update(table, id, { ...(name && { name }), ...(updates.icon && { icon: updates.icon }) }, ['name', 'icon']);
    },
    remove: (id: string): void => {
      db.run(`DELETE FROM ${table} WHERE id = ?`, id);
    },
  };
};
