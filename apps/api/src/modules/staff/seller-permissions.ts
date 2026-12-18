import type { StaffPrincipal } from './staff-principal';

export const sellerPermissions = ['sales', 'customers', 'stock', 'summary', 'history', 'returns', 'products', 'inventory', 'payments', 'profiles', 'transfers', 'suppliers', 'payables', 'loans'] as const;
export type SellerPermission = typeof sellerPermissions[number];

export const legacyPermissions: SellerPermission[] = ['sales', 'customers', 'stock'];

export function hasSellerPermission(principal: StaffPrincipal, areas: readonly SellerPermission[]) {
  return principal.role === 'administrator'
    || areas.some((area) => (principal.permissions ?? legacyPermissions).includes(area));
}
