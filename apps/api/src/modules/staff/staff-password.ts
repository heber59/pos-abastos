import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

type PasswordDigest = {
  readonly salt: Buffer;
  readonly hash: Buffer;
};

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const maxBytes = 1024;
const dummy = { salt: randomBytes(16), hash: randomBytes(32) };

export function normalizeStaffLogin(login: string): string {
  const value = typeof login === 'string' ? login.trim() : '';
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(value)) {
    throw new RangeError('El usuario debe tener de 1 a 64 caracteres ASCII permitidos');
  }
  return value.toLowerCase();
}

export async function hashNewStaffPassword(password: string, seller = false): Promise<PasswordDigest> {
  const value = normalizePassword(password);
  if (value === null) throw new RangeError('La contraseña debe tener hasta 1024 bytes');
  if (seller && ([...value].length < 6 || !/\p{Lu}/u.test(value)
    || !/\p{Nd}/u.test(value) || !/[\p{P}\p{S}]/u.test(value))) {
    throw new RangeError('Usa al menos 6 caracteres, una mayúscula, un número y un carácter especial.');
  }
  if (!seller && [...value].length < 15) {
    throw new RangeError('La contraseña debe tener al menos 15 caracteres y hasta 1024 bytes');
  }
  const salt = randomBytes(16);
  return { salt, hash: await derive(value, salt) };
}

export async function matchesStaffPassword(password: string, digest: PasswordDigest | null): Promise<boolean> {
  const value = normalizePassword(password);
  const expected = digest !== null && value !== null ? digest : dummy;
  const derived = await derive(value ?? '', expected.salt);
  const matches = timingSafeEqual(derived, expected.hash);
  derived.fill(0);
  return value !== null && digest !== null && matches;
}

function normalizePassword(password: string): string | null {
  if (typeof password !== 'string' || Buffer.byteLength(password) > maxBytes) return null;
  const value = password.normalize('NFC');
  return Buffer.byteLength(value) <= maxBytes ? value : null;
}

async function derive(password: string, salt: Buffer): Promise<Buffer> {
  const input = Buffer.from(password);
  try {
    return await new Promise((resolve, reject) => {
      scrypt(input, salt, 32, options, (error, hash) => {
        if (error) reject(error);
        else resolve(hash);
      });
    });
  } finally {
    input.fill(0);
  }
}
