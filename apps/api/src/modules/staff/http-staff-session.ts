import { UnauthorizedException } from '@nestjs/common';
import type { PostgresStaffSessionRepository } from './postgres-staff-session-repository';

export async function requireStaffSession(
  sessions: PostgresStaffSessionRepository, authorization: unknown,
) {
  const token = typeof authorization === 'string'
    ? /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization)?.[1]
    : undefined;
  if (!token) throw new UnauthorizedException('La sesión no está disponible');
  const principal = await sessions.resolve(token);
  if (!principal) throw new UnauthorizedException('La sesión no está disponible');
  return { token, principal };
}
