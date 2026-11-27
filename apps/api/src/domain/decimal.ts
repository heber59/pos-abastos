export type Decimal = {
  readonly coefficient: bigint;
  readonly scale: number;
};

export function readPositiveDecimal(value: string, field: string): Decimal {
  const decimal = readNonNegativeDecimal(value, field);
  if (decimal.coefficient === 0n) {
    throw new RangeError(`${field} debe ser mayor que cero`);
  }
  return decimal;
}

export function readNonNegativeDecimal(value: string, field: string): Decimal {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!/^[0-9]+(?:\.[0-9]+)?$/.test(text)) {
    throw new RangeError(`${field} debe ser un decimal no negativo con punto decimal`);
  }

  const [whole, fraction = ''] = text.split('.');
  return { coefficient: BigInt(whole + fraction), scale: fraction.length };
}

export function writeDecimal({ coefficient, scale }: Decimal): string {
  const sign = coefficient < 0n ? '-' : '';
  const magnitude = coefficient < 0n ? -coefficient : coefficient;
  const digits = magnitude.toString().padStart(scale + 1, '0');
  if (scale === 0) {
    return sign + digits;
  }

  const whole = digits.slice(0, -scale);
  const fraction = digits.slice(-scale).replace(/0+$/, '');
  return sign + (fraction.length > 0 ? `${whole}.${fraction}` : whole);
}

export function multiplyDecimals(left: Decimal, right: Decimal): Decimal {
  return {
    coefficient: left.coefficient * right.coefficient,
    scale: left.scale + right.scale,
  };
}

export function addDecimals(left: Decimal, right: Decimal): Decimal {
  return combineDecimals(left, right.coefficient, right.scale);
}

export function subtractDecimals(left: Decimal, right: Decimal): Decimal {
  return combineDecimals(left, -right.coefficient, right.scale);
}

function combineDecimals(left: Decimal, rightCoefficient: bigint, rightScale: number): Decimal {
  const scale = Math.max(left.scale, rightScale);
  const leftScaled = left.coefficient * 10n ** BigInt(scale - left.scale);
  const rightScaled = rightCoefficient * 10n ** BigInt(scale - rightScale);
  return { coefficient: leftScaled + rightScaled, scale };
}
