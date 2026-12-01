const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 12 });
const measure = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 9 });

export const cop = (amount) => money.format(amount);

export function stockLabel(product) {
  if (product.baseUnit === 'unit') return measure.format(product.quantity) + ' unidades';
  return measure.format(Number(product.quantity) / 1000) + ' kg';
}

export function cashTotal(quantity, price) {
  const parts = [quantity, price].map((value) => /^(\d{1,12})(?:[.,](\d{1,6}))?$/.exec(value.trim()));
  if (parts.some((part) => !part)) return null;
  const scale = parts.reduce((sum, [, , fraction = '']) => sum + fraction.length, 0);
  const amount = parts.reduce((product, [, whole, fraction = '']) => product * BigInt(whole + fraction), 1n);
  if (amount === 0n) return null;
  const digits = amount.toString().padStart(scale + 1, '0');
  return scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits;
}
