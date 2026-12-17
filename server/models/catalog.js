// Product types per section. Keep in sync with client/src/lib/catalog.js
export const CATALOG = {
  men: ['sneakers', 'loafers', 'boots', 'dress_shoes', 'sandals', 'tshirts', 'shirts', 'polos', 'knitwear', 'sweatshirts', 'jeans', 'trousers', 'shorts', 'jackets', 'coats', 'bags', 'other'],
  women: ['sneakers', 'loafers', 'boots', 'heels', 'flats', 'sandals', 'tshirts', 'tops', 'shirts', 'knitwear', 'sweatshirts', 'dresses', 'skirts', 'jeans', 'trousers', 'shorts', 'jackets', 'coats', 'bags', 'other'],
};
export const ALL_TYPES = [...new Set(Object.values(CATALOG).flat())];
