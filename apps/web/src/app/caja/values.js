const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 12 });
const measure = new Intl.NumberFormat('es-CO');
const dateTime = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota',
});

export const cop = (amount) => money.format(amount);
export const saleDateTime = (timestamp) => dateTime.format(new Date(timestamp));

export function moneyInputAmount(input) {
  const value = input.trim().replace(/(?<=\d)[ \u00a0\u202f](?=\d{3}(?:[ \u00a0\u202f,]|$))/g, '.');
  if (/^(?:\$\s*)?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(value)) {
    return value.replace(/[$.\s]/g, '').replace(',', '.');
  }
  if (/^\d+\.\d+$/.test(value)) return value;
  return '';
}

export function formatMoneyInput(value) {
  const amount = moneyInputAmount(value);
  if (!amount) return value;
  const [integer, fraction] = amount.split('.');
  return '$ ' + integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraction ? ',' + fraction : '');
}

export function editMoneyInput(value) {
  return value.startsWith('$') ? moneyInputAmount(value).replace('.', ',') || value : value;
}

export function stockLabel(product) {
  const [whole, fraction = ''] = product.quantity.split('.');
  const shift = product.baseUnit === 'g' ? 3 : 0;
  const digits = whole.padStart(shift + 1, '0');
  const boundary = digits.length - shift;
  const integer = measure.format(BigInt(digits.slice(0, boundary)));
  const decimals = (digits.slice(boundary) + fraction).replace(/0+$/, '');
  return integer + (decimals ? ',' + decimals : '') + (shift ? ' kg' : ' unidades');
}

export function cashTotal(quantity, price, negotiated = false) {
  const parts = [quantity, price].map((value) => /^(\d{1,12})(?:[.,](\d{1,6}))?$/.exec(value.trim()));
  if (parts.some((part) => !part)) return null;
  const scale = parts.reduce((sum, [, , fraction = '']) => sum + fraction.length, 0);
  const amount = parts.reduce((product, [, whole, fraction = '']) => product * BigInt(whole + fraction), 1n);
  if (amount === 0n) return null;
  if (negotiated) return price;
  const digits = amount.toString().padStart(scale + 1, '0');
  return scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits;
}
