import { createContext, useContext, useEffect, useMemo, useState } from 'react';

// Pieces a business account has picked for its next bulk order (kept in the browser between visits)
const BulkContext = createContext(null);
const KEY = 'bulk';

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };

export function BulkProvider({ children }) {
  const [items, setItems] = useState(read);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(items)); }, [items]);

  const value = useMemo(() => ({
    items,
    has: (id) => items.some((p) => p.id === id),
    add: (p) => setItems((list) => (list.some((x) => x.id === p.id) ? list : [
      ...list, { id: p.id, name: p.name, brand: p.brand, price: p.price, size: p.size, image: p.images?.[0] },
    ])),
    remove: (id) => setItems((list) => list.filter((p) => p.id !== id)),
    removeMany: (ids) => setItems((list) => list.filter((p) => !ids.includes(p.id))),
    clear: () => setItems([]),
  }), [items]);

  return <BulkContext.Provider value={value}>{children}</BulkContext.Provider>;
}

export const useBulk = () => useContext(BulkContext);
