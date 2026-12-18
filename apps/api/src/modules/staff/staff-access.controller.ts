import { directoryPage } from '../directory-page';
import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException,
  Get, Header, Headers, HttpCode, NotFoundException, Param, Post, Put, Query, UnauthorizedException,
} from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { auditedWrite } from '../../database/audited-write';
import { hashToken } from '../../domain/opaque-token';
import { auditSignIn } from '../platform/postgres-access-audit';
import { PostgresPlatformOperator } from '../platform/postgres-platform-operator';
import { CredentialAttempts } from './credential-attempts';
import { readProfile, updateProfile, sendReset, resetPassword } from './staff-profile';
import { requireStaffSession } from './http-staff-session';
import { PostgresStaffCredentials, StaffProvisioningDeniedError } from './postgres-staff-credentials';
import { PostgresStaffSessionRepository } from './postgres-staff-session-repository';
import { legacyPermissions, sellerPermissions, type SellerPermission } from './seller-permissions';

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
    const fields = body && typeof body === 'object' && !Array.isArray(body)
      ? { businessId: '', ...body } : body;
    const [businessId, login, password] = readFields(fields, ['businessId', 'login', 'password']);
    const key = JSON.stringify([businessId, login.trim().toLowerCase()]);
    const session = await this.attempts.run(
      () => auditSignIn(this.database, async (client) => {
        const expiresAt = new Date(Date.now() + sessionDurationMs);
        if (!businessId) {
          const operator = await new PostgresPlatformOperator(client).signIn(login, password, expiresAt);
          if (operator) {
            return {
              session: { ...operator, scope: 'platform' as const },
              event: { actorKind: 'platform', outcome: 'granted' },
            };
          }
        }
        const session = await this.credentials.signIn(
          businessId, login, password, expiresAt, client,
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

  @Get('perfil')
  @Header('Cache-Control', 'no-store')
  async profile(@Headers('authorization') auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    return readProfile(this.database, principal);
  }

  @Post('perfil')
  @HttpCode(204)
  async saveProfile(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    await updateProfile(this.database, principal, body);
  }

  @Post('enlace')
  @HttpCode(204)
  async sendLink(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    const [password, email] = readFields(body, ['password', 'email']);
    await this.attempts.run(() => sendReset(this.database, principal, password, email),
      'reset:' + JSON.stringify([principal.businessId, principal.staffId]));
  }

  @Post('clave')
  @HttpCode(204)
  async changePassword(@Body() body: unknown) {
    const [token, password] = readFields(body, ['token', 'password']);
    await this.attempts.run(() => resetPassword(this.database, token, password));
  }

  @Get('negocios')
  @Header('Cache-Control', 'no-store')
  async businesses(@Headers('authorization') authorization: unknown) {
    const { principal } = await requireStaffSession(this.sessions, authorization);
    const { rows } = await this.database.query<{ business_id: string }>(
      `SELECT target.business_id FROM staff_accounts source
       JOIN staff_accounts target USING (account_business_id, account_staff_id)
       WHERE source.business_id = $1 AND source.staff_id = $2 AND source.active AND target.active
       ORDER BY target.business_id`,
      [principal.businessId, principal.staffId],
    );
    return { businessId: principal.businessId, businesses: rows.map(row => row.business_id) };
  }

  @Post('negocios')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async switchBusiness(@Headers('authorization') authorization: unknown, @Body() body: unknown) {
    const { token, principal } = await requireStaffSession(this.sessions, authorization);
    const [from, to] = readFields(body, ['fromBusinessId', 'businessId']);
    if (from !== principal.businessId || from === to) throw new ConflictException('Revisa el negocio activo');
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query<{ staff_id: string; expires_at: Date }>(
        `UPDATE staff_sessions s SET revoked_at = clock_timestamp()
         FROM staff_accounts source JOIN staff_accounts target USING (account_business_id, account_staff_id)
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp()
           AND s.business_id = source.business_id AND s.staff_id = source.staff_id
           AND source.active AND target.active AND target.business_id = $2
         RETURNING target.staff_id, s.expires_at`,
        [hashToken(token), to],
      );
      const membership = rows[0];
      const next = membership && await new PostgresStaffSessionRepository(client).issue(
        { staffId: membership.staff_id }, to, membership.expires_at,
      );
      if (!next) throw new ForbiddenException('Negocio no disponible');
      await client.query('COMMIT');
      return next;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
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
    const { principal } = await requireStaffSession(this.sessions, authorization, 'profiles');
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException();
    const { permissions, ...credentials } = body as Record<string, unknown>;
    if (permissions !== undefined) requirePermissions(permissions);
    const [login, password] = readFields(credentials, ['login', 'password']);
    try {
      return await this.attempts.run(() => this.credentials.createSeller(principal, login, password, permissions));
    } catch (error) {
      if (error instanceof StaffProvisioningDeniedError) throw new ForbiddenException(error.message);
      if (error instanceof RangeError) throw new BadRequestException(error.message);
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new ConflictException('El nombre de usuario no está disponible');
      }
      throw error;
    }
  }

  @Get('vendedores')
  @Header('Cache-Control', 'no-store')
  async listSellers(@Headers('authorization') authorization: unknown, @Query('after') after: unknown,
    @Query('pagina') number?: unknown) {
    const { principal } = await requireStaffSession(this.sessions, authorization, 'profiles');
    if (after !== undefined && (typeof after !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(after))) {
      throw new BadRequestException('La página solicitada no es válida');
    }
    const page = directoryPage(number, after);
    const size = page ? 5 : 50;
    const { rows } = await this.database.query<{
      staffId: string; login: string; active: boolean; permissions: SellerPermission[] | null; total?: string;
    }>(
      `SELECT m.staff_id AS "staffId", c.login, m.active, m.seller_permissions AS permissions
       ${page ? ', count(*) over() AS total' : ''}
       FROM staff_memberships AS m JOIN staff_accounts AS c USING (business_id, staff_id)
       WHERE m.business_id = $1 AND m.role = 'seller' AND m.active AND ($2::text IS NULL OR c.login > $2)
         AND m.staff_id <> $5 AND EXISTS (
           SELECT 1 FROM staff_memberships a
           WHERE a.business_id = $1 AND a.staff_id = $5 AND a.active
             AND (a.role = 'administrator' OR ('profiles' = ANY(a.seller_permissions)
               AND COALESCE(m.seller_permissions, $6::text[]) <@ a.seller_permissions))
         )
       ORDER BY c.login LIMIT $3 OFFSET $4`,
      [principal.businessId, after ?? null, size + 1, ((page ?? 1) - 1) * size, principal.staffId, legacyPermissions],
    );
    return {
      ...(page && { pages: Math.ceil(Number(rows[0]?.total ?? 0) / size) }),
      sellers: rows.slice(0, size).map(({ total, ...seller }) => ({
        ...seller, permissions: seller.permissions ?? legacyPermissions,
      })),
      next: rows.length > size ? rows[size - 1].login : null,
    };
  }

  @Put('vendedores/:id')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async updateSeller(@Headers('authorization') authorization: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, authorization, 'profiles');
    if (!id || id.length > 128 || id !== id.trim() || !body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).some((key) => key !== 'active' && key !== 'permissions')) {
      throw new BadRequestException('Los datos del perfil no son válidos');
    }
    const { active, permissions } = body as Record<string, unknown>;
    if (active !== undefined && typeof active !== 'boolean') throw new BadRequestException();
    requirePermissions(permissions);
    const { rowCount } = await auditedWrite(this.database, principal, client => client.query(
      `UPDATE staff_memberships AS seller SET active = COALESCE($3::boolean, seller.active), seller_permissions = $4
       WHERE seller.business_id = $1 AND seller.staff_id = $2 AND seller.role = 'seller'
         AND ($3::boolean IS NOT NULL OR seller.active)
         ${manageableSeller}`,
      [principal.businessId, id, active ?? null, permissions, principal.staffId, legacyPermissions],
    ));
    if (!rowCount) throw new NotFoundException('No se encontró el perfil');
  }

  @Delete('vendedores/:id')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async removeSeller(@Headers('authorization') authorization: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, authorization, 'profiles');
    if (!id || id.length > 128 || id !== id.trim()) throw new BadRequestException('El perfil no es válido');
    const { rowCount } = await auditedWrite(this.database, principal, client => client.query(
      `UPDATE staff_memberships AS seller SET active = $3::boolean
       WHERE seller.business_id = $1 AND seller.staff_id = $2 AND seller.role = 'seller'
         ${manageableSeller}`,
      [principal.businessId, id, false, null, principal.staffId, legacyPermissions],
    ));
    if (!rowCount) throw new NotFoundException('No se encontró el perfil');
  }
}

// La fila del actor queda bloqueada hasta confirmar el cambio del perfil.
const manageableSeller = `AND seller.staff_id <> $5 AND EXISTS (
  SELECT 1 FROM staff_memberships AS actor
  WHERE actor.business_id = $1 AND actor.staff_id = $5 AND actor.active
    AND (actor.role = 'administrator' OR (
      'profiles' = ANY(actor.seller_permissions)
      AND COALESCE(seller.seller_permissions, $6::text[]) <@ actor.seller_permissions
      AND ($4::text[] IS NULL OR $4::text[] <@ actor.seller_permissions)
    ))
  FOR SHARE
)`;

function requirePermissions(permissions: unknown): asserts permissions is SellerPermission[] {
  if (!Array.isArray(permissions) || permissions.length > sellerPermissions.length
    || permissions.some(area => !sellerPermissions.includes(area))
    || new Set(permissions).size !== permissions.length) {
    throw new BadRequestException('Elige permisos válidos para el perfil');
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
