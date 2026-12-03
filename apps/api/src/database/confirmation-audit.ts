import type { PoolClient } from 'pg';

export async function recordConfirmation(
  client: PoolClient, businessId: string, actorId: string, resource: 'purchase' | 'sale', resourceId: string,
): Promise<void> {
  await client.query(
    `INSERT INTO access_audit (actor_kind, business_id, operation_actor_id, action, resource, resource_id, outcome)
     VALUES ('staff', $1, $2, 'confirm', $3, $4, 'confirmed')`,
    [businessId, actorId, resource, resourceId],
  );
}
