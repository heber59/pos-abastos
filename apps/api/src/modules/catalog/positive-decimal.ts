type Decimal = {
  readonly coefficient: bigint;
  readonly scale: number;
};

export function readPositiveDecimal(value: string, field: string): Decimal {
  if (typeof value !== 'string' || !/^[0-9]+(?:\.[0-9]+)?$/.test(value.trim())) {
    throw new RangeError(`${field} debe ser un decimal positivo con punto decimal`);
  }

  const [whole, fraction = ''] = value.trim().split('.');
  const coefficient = BigInt(whole + fraction);
  if (coefficient === 0n) {
    throw new RangeError(`${field} debe ser mayor que cero`);
  }

  return { coefficient, scale: fraction.length };
}

export function writeDecimal({ coefficient, scale }: Decimal): string {
  const digits = coefficient.toString().padStart(scale + 1, '0');
  if (scale === 0) {
    return digits;
  }

  const whole = digits.slice(0, -scale);
  const fraction = digits.slice(-scale).replace(/0+$/, '');
  return fraction.length > 0 ? `${whole}.${fraction}` : whole;
}

export function multiplyDecimals(left: Decimal, right: Decimal): Decimal {
  return {
    coefficient: left.coefficient * right.coefficient,
    scale: left.scale + right.scale,
  };
}
