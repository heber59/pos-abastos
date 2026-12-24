export function catalogLayout(count) {
  return { columns: 3, rows: count === 7 || count === 8 ? 3 : 2 };
}

function normalize(text) {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function filterProducts(products, query) {
  const term = normalize(query);
  return term ? products.filter(({ name, code }) =>
    normalize(name).includes(term) || normalize(code ?? '').includes(term)) : products;
}
