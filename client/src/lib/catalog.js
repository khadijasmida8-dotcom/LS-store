// Product types per section, grouped. Keep in sync with server/models/catalog.js
export const CATALOG = {
  men: {
    shoes: ['sneakers', 'loafers', 'boots', 'dress_shoes', 'sandals'],
    tops: ['tshirts', 'shirts', 'polos', 'knitwear', 'sweatshirts'],
    bottoms: ['jeans', 'trousers', 'shorts'],
    outerwear: ['jackets', 'coats'],
    more: ['bags', 'other'],
  },
  women: {
    shoes: ['sneakers', 'loafers', 'boots', 'heels', 'flats', 'sandals'],
    tops: ['tshirts', 'tops', 'shirts', 'knitwear', 'sweatshirts'],
    dresses_skirts: ['dresses', 'skirts'],
    bottoms: ['jeans', 'trousers', 'shorts'],
    outerwear: ['jackets', 'coats'],
    more: ['bags', 'other'],
  },
};

export const typesFor = (category) => Object.values(CATALOG[category] || {}).flat();
export const groupOf = (category, type) =>
  Object.entries(CATALOG[category] || {}).find(([, types]) => types.includes(type))?.[0];
