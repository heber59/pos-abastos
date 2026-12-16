import { BadRequestException } from '@nestjs/common';

export function directoryPage(value: unknown, after: unknown) {
  if (value === undefined) return undefined;
  if (after !== undefined || typeof value !== 'string' || !/^[1-9]\d{0,8}$/.test(value)) {
    throw new BadRequestException('La página solicitada no es válida');
  }
  return Number(value);
}
