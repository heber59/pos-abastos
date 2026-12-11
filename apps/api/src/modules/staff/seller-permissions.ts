import type { StaffPrincipal } from './staff-principal';

export const sellerPermissions = ['sales', 'customers', 'stock'] as const;
export type SellerPermission = typeof sellerPermissions[number];

export function hasSellerPermission(principal: StaffPrincipal, areas: readonly SellerPermission[]) {
  return principal.role === 'administrator'
    || areas.some((area) => (principal.permissions ?? sellerPermissions).includes(area));
}
