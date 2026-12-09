export function scaleDecimal(value, positions) {
  const [whole, fraction = ''] = value.split('.');
  const digits = whole + fraction;
  const point = whole.length + positions;
  const integer = point <= 0 ? '0' : digits.slice(0, point).padEnd(point, '0');
  const decimal = (point <= 0 ? '0'.repeat(-point) + digits : digits.slice(point)).replace(/0+$/, '');
  return integer.replace(/^0+(?=\d)/, '') + (decimal ? '.' + decimal : '');
}

export function formatAmount(format, baseUnit) {
  return baseUnit === 'g' ? scaleDecimal(format.factorToBase, -3) : format.factorToBase;
}
