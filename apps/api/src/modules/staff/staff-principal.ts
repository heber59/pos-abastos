import type { BusinessPrincipal } from '../../domain/business-principal';
import type { PostgresStaffMembershipRepository } from './postgres-staff-membership-repository';
import type { SellerPermission } from './seller-permissions';

/** Identidad que debe obtenerse después de verificar la sesión. */
export type VerifiedStaffIdentity = {
  readonly staffId: string;
};

export type StaffPrincipal = BusinessPrincipal & VerifiedStaffIdentity & {
  readonly permissions?: readonly SellerPermission[];
};

export async function resolveStaffPrincipal(
  memberships: Pick<PostgresStaffMembershipRepository, 'findActiveRole'>,
  identity: VerifiedStaffIdentity | null,
  businessId: string,
): Promise<StaffPrincipal | null> {
  if (identity === null) return null;

  const { staffId } = identity;
  const role = await memberships.findActiveRole(businessId, staffId);
  return role === null ? null : Object.freeze({ staffId, businessId, role });
}
