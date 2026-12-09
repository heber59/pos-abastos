export const sellerPasswordHint = 'Usa al menos 6 caracteres, una mayúscula, un número y un carácter especial.';

export function validSellerPassword(password) {
  const value = password.normalize('NFC');
  return [...value].length >= 6 && /\p{Lu}/u.test(value) && /\p{Nd}/u.test(value) && /[\p{P}\p{S}]/u.test(value);
}
