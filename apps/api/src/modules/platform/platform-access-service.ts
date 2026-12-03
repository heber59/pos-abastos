import type { Pool } from 'pg';
import { auditSignIn } from './postgres-access-audit';
import { PostgresPlatformOperator } from './postgres-platform-operator';

export class PlatformAccessService {
  constructor(private readonly database: Pick<Pool, 'connect'>) {}

  async signIn(login: string, password: string, expiresAt: Date) {
    return auditSignIn(this.database, async (client) => {
      const session = await new PostgresPlatformOperator(client).signIn(login, password, expiresAt);
      return {
        session,
        event: { actorKind: 'platform', outcome: session === null ? 'denied' : 'granted' },
      };
    });
  }
}
