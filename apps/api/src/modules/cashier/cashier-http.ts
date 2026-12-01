import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

export function fields(input: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || Object.keys(input).some((key) => !allowed.includes(key))) {
    throw new BadRequestException('Envía únicamente los datos solicitados');
  }
  return input as Record<string, unknown>;
}

export function text(value: unknown): string {
  if (typeof value !== 'string' || value.length > 1024 || value.includes('\0')) {
    throw new BadRequestException('Se requiere un valor textual válido');
  }
  return value;
}

export function optionalText(value: unknown): string | undefined {
  return value === undefined ? undefined : text(value);
}

export function lines(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100) {
    throw new BadRequestException('Envía entre 1 y 100 líneas');
  }
  return value;
}

export function found<T>(value: T | null): T {
  if (value === null) throw new NotFoundException('El registro no existe');
  return value;
}

export async function cashierOperation<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof RangeError) throw new BadRequestException(error.message);
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
      throw new ConflictException('La clave de la operación ya está registrada');
    }
    throw error;
  }
}
