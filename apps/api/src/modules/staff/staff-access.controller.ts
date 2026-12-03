import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException,
  Get, Header, Headers, HttpCode, Post, UnauthorizedException,
} from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { auditSignIn } from '../platform/postgres-access-audit';
import { CredentialAttempts } from './credential-attempts';
import { requireStaffSession } from './http-staff-session';
import { PostgresStaffCredentials, StaffProvisioningDeniedError } from './postgres-staff-credentials';
import { PostgresStaffSessionRepository } from './postgres-staff-session-repository';

const sessionDurationMs = 8 * 60 * 60 * 1000;

@Controller('acceso')
export class StaffAccessController {
  private readonly credentials: PostgresStaffCredentials;
  private readonly sessions: PostgresStaffSessionRepository;
  private readonly attempts = new CredentialAttempts();

  constructor(private readonly database: PostgresConnection) {
    this.credentials = new PostgresStaffCredentials(database);
    this.sessions = new PostgresStaffSessionRepository(database);
  }

  @Post('sesion')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async signIn(@Body() body: unknown) {
    const [businessId, login, password] = readFields(body, ['businessId', 'login', 'password']);
    const key = JSON.stringify([businessId, login.trim().toLowerCase()]);
    const session = await this.attempts.run(
      () => auditSignIn(this.database, async (client) => {
        const session = await this.credentials.signIn(
          businessId, login, password, new Date(Date.now() + sessionDurationMs), client,
        );
        if (session === null) return { session, event: { actorKind: 'staff', outcome: 'denied' } };
        const principal = await new PostgresStaffSessionRepository(client).resolve(session.token);
        if (principal === null) throw new Error('No se pudo identificar la sesión emitida');
        return {
          session,
          event: {
            actorKind: 'staff', outcome: 'granted', staffId: principal.staffId, businessId: principal.businessId,
          },
        };
      }),
      key,
    );
    if (!session) throw new UnauthorizedException('No se pudo iniciar sesión');
    return session;
  }

  @Get('sesion')
  @Header('Cache-Control', 'no-store')
  async read(@Headers('authorization') authorization: unknown) {
    return (await requireStaffSession(this.sessions, authorization)).principal;
  }

  @Delete('sesion')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async logout(@Headers('authorization') authorization: unknown): Promise<void> {
    const { token } = await requireStaffSession(this.sessions, authorization);
    await this.sessions.revoke(token);
  }

  @Post('vendedores')
  @Header('Cache-Control', 'no-store')
  async createSeller(@Headers('authorization') authorization: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, authorization);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    const [login, password] = readFields(body, ['login', 'password']);
    try {
      return await this.attempts.run(() => this.credentials.createSeller(principal, login, password));
    } catch (error) {
      if (error instanceof StaffProvisioningDeniedError) throw new ForbiddenException(error.message);
      if (error instanceof RangeError) throw new BadRequestException(error.message);
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new ConflictException('El usuario no está disponible en este negocio');
      }
      throw error;
    }
  }
}

function readFields(body: unknown, keys: readonly string[]): string[] {
  if (body === null || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).length !== keys.length) {
    throw new BadRequestException('Envía únicamente los datos solicitados');
  }
  return keys.map((key) => {
    const value = (body as Record<string, unknown>)[key];
    const maxBytes = key === 'password' ? 1024 : 128;
    if (typeof value !== 'string' || Buffer.byteLength(value) > maxBytes) {
      throw new BadRequestException('Los datos de acceso no son válidos');
    }
    return value;
  });
}
