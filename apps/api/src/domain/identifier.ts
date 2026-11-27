export function validateId(id: string): string {
  if (typeof id !== 'string' || id.trim().length === 0 || id !== id.trim()) {
    throw new RangeError('Se requiere un identificador sin espacios exteriores');
  }
  return id;
}
