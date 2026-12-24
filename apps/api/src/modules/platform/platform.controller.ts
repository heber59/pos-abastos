import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, Header, Headers,
  HttpCode, Inject, Optional, Param, Post, Put, Query, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { hashToken } from '../../domain/opaque-token';
import { brandingRequest, brandingResponse } from '../business/branding-http';
import { PostgresBusinessBrandingRepository } from '../business/postgres-business-branding-repository';
import { fields, found, optionalText, text } from '../cashier/cashier-http';
import { CredentialAttempts } from '../staff/credential-attempts';
import {
  BusinessInvitationService, InvitationAuthorizationError, InvitationDeliveryError, type InvitationDelivery,
} from './business-invitation-service';
import { PlatformAccessService } from './platform-access-service';
import { AccessAuditDeniedError, PostgresAccessAudit } from './postgres-access-audit';
import { BusinessAlreadyExistsError, PostgresBusinessInvitations } from './postgres-business-invitations';
import { PostgresPlatformOperator } from './postgres-platform-operator';
import { PostgresPlatformSubscriptions, subscriptionInput } from './postgres-platform-subscriptions';

export const PLATFORM_DELIVERY = Symbol('PLATFORM_DELIVERY');
export const PLATFORM_WEB_BASE = Symbol('PLATFORM_WEB_BASE');
const noStore = () => Header('Cache-Control', 'no-store');
const expiresIn = 8 * 60 * 60 * 1000;

@Controller('plataforma')
export class PlatformController {
  private readonly sessions: PostgresPlatformOperator;
  private readonly access: PlatformAccessService;
  private readonly audit: PostgresAccessAudit;
  private readonly invitations: PostgresBusinessInvitations;
  private readonly attempts = new CredentialAttempts();

  constructor(
    private readonly database: PostgresConnection,
    @Optional() @Inject(PLATFORM_DELIVERY) private readonly delivery?: InvitationDelivery,
    @Optional() @Inject(PLATFORM_WEB_BASE) private readonly webBase?: string,
  ) {
    this.sessions = new PostgresPlatformOperator(database);
    this.access = new PlatformAccessService(database);
    this.audit = new PostgresAccessAudit(database, this.sessions);
    this.invitations = new PostgresBusinessInvitations(database);
  }

  @Post('sesion')
  @HttpCode(200)
  @noStore()
  async login(@Body() body: unknown) {
    const input = fields(body, ['login', 'password']);
    const login = text(input.login);
    const password = text(input.password);
    const session = await this.attempts.run(
      () => this.access.signIn(login, password, new Date(Date.now() + expiresIn)),
      'platform:' + login.trim().toLowerCase(),
    );
    if (!session) throw new UnauthorizedException('No se pudo iniciar sesión');
    return session;
  }

  @Get('sesion')
  @noStore()
  async session(@Headers('authorization') auth: unknown) {
    return (await this.requireOperator(auth)).operator;
  }

  @Delete('sesion')
  @HttpCode(204)
  @noStore()
  async logout(@Headers('authorization') auth: unknown) {
    const { token } = await this.requireOperator(auth);
    await this.sessions.revoke(token);
  }

  @Get('negocios')
  @noStore()
  async businesses(@Headers('authorization') auth: unknown, @Query('after') after: unknown, @Query('limit') limit: unknown) {
    await this.requireOperator(auth);
    return platformOperation(() => this.invitations.list(optionalText(after), pageSize(limit)));
  }

  @Get('suscripciones')
  @noStore()
  async subscriptions(@Headers('authorization') auth: unknown, @Query('after') after: unknown, @Query('limit') limit: unknown,
    @Query('q') q: unknown, @Query('status') status: unknown) {
    await this.requireOperator(auth);
    return platformOperation(() => new PostgresPlatformSubscriptions(this.database).list(optionalText(after), pageSize(limit), optionalText(q), optionalText(status)));
  }

  @Put('negocios/:id/suscripcion')
  @HttpCode(204)
  @noStore()
  async saveSubscription(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { operator } = await this.requireOperator(auth);
    await platformOperation(async () => {
      const input = subscriptionInput(fields(body, ['monthlyFeeCop', 'expiresOn', 'revision']));
      const result = await new PostgresPlatformSubscriptions(this.database).save(id, input, operator.login);
      if (result === 'missing') found(null);
      if (result === 'conflict') throw new ConflictException('La suscripción cambió. Recarga antes de guardar.');
    });
  }

  private async businessBranding(auth: unknown, id: string) {
    await this.requireOperator(auth);
    const result = await this.database.query(
      'SELECT 1 FROM platform_businesses WHERE business_id = $1 UNION ALL SELECT 1 FROM staff_memberships WHERE business_id = $1 LIMIT 1',
      [text(id)],
    );
    found(result.rows[0] ?? null);
    return new PostgresBusinessBrandingRepository(this.database);
  }

  @Get('negocios/:id/marca')
  @noStore()
  async branding(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const repository = await this.businessBranding(auth, id);
    return brandingResponse(await repository.findByBusiness(id));
  }

  @Put('negocios/:id/marca')
  @noStore()
  async saveBranding(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const repository = await this.businessBranding(auth, id);
    return platformOperation(async () => {
      const { branding, revision } = brandingRequest(body);
      const conflict = new ConflictException('La marca cambió. Recarga antes de guardar.');
      try {
        const saved = revision === 0 ? await repository.create(id, branding)
          : await repository.replace(id, branding, revision);
        if (!saved) throw conflict;
        return brandingResponse(saved);
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === '23505') throw conflict;
        throw error;
      }
    });
  }

  @Get('auditoria')
  @noStore()
  async events(
    @Headers('authorization') auth: unknown, @Query('businessId') businessId: unknown,
    @Query('before') before: unknown, @Query('limit') limit: unknown,
  ) {
    const { token } = await this.requireOperator(auth);
    return platformOperation(() => this.audit.read(token, {
      businessId: optionalText(businessId), before: optionalText(before), limit: pageSize(limit),
    }));
  }

  @Post('negocios')
  @noStore()
  async invite(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { token } = await this.requireOperator(auth);
    const input = fields(body, ['businessId', 'businessName', 'email', 'expiresAt']);
    return platformOperation(async () => {
      const { businessId } = await this.service(true).invite(token, {
        businessId: text(input.businessId), businessName: text(input.businessName),
        email: text(input.email), expiresAt: new Date(text(input.expiresAt)),
      });
      return { businessId };
    });
  }

  @Post('negocios/nuevo-con-administrador')
  @noStore()
  async createForAdministrator(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { operator } = await this.requireOperator(auth);
    const input = fields(body, ['sourceBusinessId', 'login', 'businessId', 'businessName']);
    return found(await platformOperation(() => this.invitations.createForAdministrator(
      operator, text(input.sourceBusinessId), text(input.login), text(input.businessId), text(input.businessName),
    )));
  }

  @Post('negocios/:id/vincular')
  @noStore()
  async linkAccount(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { operator } = await this.requireOperator(auth);
    const input = fields(body, ['sourceBusinessId', 'login', 'role']);
    const result = await platformOperation(() => this.invitations.linkAccount(
      operator, id, text(input.sourceBusinessId), text(input.login), text(input.role),
    ));
    if (result === false) throw new ConflictException('El usuario ya está registrado en el negocio de destino');
    return found(result);
  }

  @Post('negocios/:id/reenviar')
  @HttpCode(204)
  @noStore()
  async resend(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { token } = await this.requireOperator(auth);
    const input = fields(body, ['email', 'expiresAt']);
    await platformOperation(async () => found(await this.service(true).resend(
      token, id, text(input.email), new Date(text(input.expiresAt)),
    )));
  }

  @Post('negocios/:id/revocar')
  @HttpCode(204)
  @noStore()
  async revoke(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { token } = await this.requireOperator(auth);
    const revoked = await platformOperation(() => this.service().revoke(token, id));
    if (!revoked) found(null);
  }

  @Post('invitaciones/aceptar')
  @HttpCode(200)
  @noStore()
  async accept(@Body() body: unknown) {
    const input = fields(body, ['token', 'login', 'password']);
    const token = text(input.token);
    const login = text(input.login);
    const password = text(input.password);
    const accepted = await platformOperation(() => this.attempts.run(
      () => this.service().accept(token, login, password),
      'invitation:' + hashToken(token).toString('hex'),
    ));
    if (!accepted) throw new BadRequestException('La invitación no está disponible');
    return { next: '/acceso' };
  }

  private service(needsDelivery = false): BusinessInvitationService {
    if (!this.webBase || (needsDelivery && !this.delivery)) throw unavailable();
    try {
      return new BusinessInvitationService(this.sessions, this.invitations, this.delivery ?? {
        async deliver() { throw unavailable(); },
      }, this.webBase);
    } catch {
      throw unavailable();
    }
  }

  private async requireOperator(auth: unknown) {
    const match = typeof auth === 'string' ? /^Bearer (pl_[A-Za-z0-9_-]{43})$/i.exec(auth) : null;
    const token = match?.[1];
    const operator = token ? await this.sessions.resolve(token) : null;
    if (!token || !operator) throw new UnauthorizedException('La sesión no está disponible');
    return { token, operator };
  }
}

function pageSize(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  const input = text(value);
  if (!/^(?:[1-9][0-9]?|100)$/.test(input)) throw new BadRequestException('Indica un límite entre 1 y 100');
  return Number(input);
}

function unavailable() {
  return new ServiceUnavailableException('La entrega de invitaciones no está disponible');
}

async function platformOperation<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof RangeError) throw new BadRequestException(error.message);
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505'
      && 'constraint' in error && error.constraint === 'staff_login_registry_pkey') {
      throw new ConflictException('El usuario ya está registrado');
    }
    if (error instanceof BusinessAlreadyExistsError) throw new ConflictException(error.message);
    if (error instanceof InvitationDeliveryError) throw new ServiceUnavailableException(error.message);
    if (error instanceof InvitationAuthorizationError || error instanceof AccessAuditDeniedError) {
      throw new UnauthorizedException('La sesión no está disponible');
    }
    throw error;
  }
}
