import type { Database } from '../database.ts';
import type { CreateOtherAssetData, OtherAsset, UpdateOtherAssetData } from '../../src/types/otherAsset.ts';
import { createCategoryStore } from './categories.ts';
import { money, newId, now } from './util.ts';

export const createOtherAssetService = (db: Database) => {
  const categories = createCategoryStore(db, 'other_asset_categories');

  return {
    list: (): OtherAsset[] => db.all<OtherAsset>('SELECT * FROM other_assets ORDER BY created_at DESC, rowid DESC'),

    create(data: CreateOtherAssetData): void {
      db.insert('other_assets', {
        id: newId(),
        name: data.name,
        category: data.category,
        purchase_date: data.purchase_date,
        purchase_price: money(data.purchase_price),
        current_value: money(data.current_value),
        note: data.note || null,
        created_at: now(),
        updated_at: now(),
      });
    },

    update(id: string, data: UpdateOtherAssetData): void {
      const values = { ...data, updated_at: now() };
      if (values.purchase_price !== undefined) values.purchase_price = money(values.purchase_price);
      if (values.current_value !== undefined) values.current_value = money(values.current_value);
      db.update('other_assets', id, values,
        ['name', 'category', 'purchase_date', 'purchase_price', 'current_value', 'note', 'updated_at']);
    },

    remove(id: string): void {
      db.run('DELETE FROM other_assets WHERE id = ?', id);
    },

    listCategories: categories.list,
    createCategory: (data: { name: string; icon: string }) => categories.create(data.name, data.icon),

    /** Gli asset salvano il nome della categoria: rinominandola vanno aggiornati anche loro. */
    updateCategory: (id: string, updates: { name?: string; icon?: string }): void =>
      db.tx(() => {
        const previous = categories.get(id).name;
        categories.update(id, updates);
        db.run('UPDATE other_assets SET category = ? WHERE category = ?', categories.get(id).name, previous);
      }),

    deleteCategory(id: string): void {
      const { count } = db.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM other_assets WHERE category = ?', categories.get(id).name,
      )!;
      if (count > 0) {
        throw new Error(`Impossibile eliminare: ${count} ${count === 1 ? 'asset usa' : 'asset usano'} questa categoria`);
      }
      categories.remove(id);
    },
  };
};
