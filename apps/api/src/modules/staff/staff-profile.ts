import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { createOpaqueToken, hashToken } from '../../domain/opaque-token';
import type { PostgresConnection } from '../../database/postgres-connection';
import { smtpEmail, validEmail } from '../email/smtp';
import { hashNewStaffPassword, matchesStaffPassword } from './staff-password';
import type { StaffPrincipal } from './staff-principal';
import { decodeProfilePhoto } from './profile-photo';

async function account(db: PostgresConnection, user: StaffPrincipal) {
  const { rows } = await db.query<{
    business_id: string; staff_id: string; description: string | null; login: string; name: string; business: string;
    email: string | null; hash: Buffer; salt: Buffer; phone: string | null; photo: Buffer | null;
  }>(`SELECT c.business_id, c.staff_id, c.login, coalesce(c.display_name,c.login) AS name,
      coalesce(b.name,p.name,a.business_id) AS business, coalesce(c.verified_email,i.email) AS email,
      c.password_hash AS hash, c.password_salt AS salt, c.receipt_description AS description, c.profile_phone AS phone, c.profile_photo AS photo
    FROM staff_accounts a JOIN staff_credentials c
      ON (c.business_id,c.staff_id) = (a.account_business_id,a.account_staff_id)
    LEFT JOIN staff_creation_events e ON (e.business_id,e.staff_id) = (c.business_id,c.staff_id)
    LEFT JOIN business_invitations i ON i.invitation_id = e.invitation_id AND i.consumed_at IS NOT NULL
    LEFT JOIN business_branding b ON b.business_id = a.business_id
    LEFT JOIN platform_businesses p ON p.business_id = a.business_id
    WHERE a.business_id=$1 AND a.staff_id=$2 AND a.active`, [user.businessId, user.staffId]);
  if (!rows.length) throw new BadRequestException();
  return rows[0];
}

export async function readProfile(db: PostgresConnection, user: StaffPrincipal) {
  const { name, login, business, email, phone, description, photo } = await account(db, user);
  return { name, login, business, email, phone, description, photo: photo ? 'data:image/jpeg;base64,' + photo.toString('base64') : null };
}

export async function updateProfile(db: PostgresConnection, user: StaffPrincipal, body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some(key => !['name', 'phone', 'description', 'photo'].includes(key))) throw new BadRequestException();
  const { name, phone, description, photo } = body as Record<string, unknown>;
  if (typeof name !== 'string' || !name.trim() || Buffer.byteLength(name) > 128 || name.includes('\0')) {
    throw new BadRequestException();
  }
  if (phone !== undefined && (typeof phone !== 'string' || phone.length > 32
    || (phone.trim() && !/^(?=.*\d)[+\d ().-]+$/.test(phone.trim())))) throw new BadRequestException();
  if (description !== undefined && (typeof description !== 'string' || description.length > 500
    || description.includes('\0'))) throw new BadRequestException();
  const image = photo === undefined || photo === '' ? null : decodeProfilePhoto(photo);
  const { rowCount } = await db.query(
    `UPDATE staff_credentials c SET display_name=$3,
      receipt_description=CASE WHEN $8 THEN $9 ELSE c.receipt_description END,
      profile_phone=CASE WHEN $4 THEN $5 ELSE c.profile_phone END,
      profile_photo=CASE WHEN $6 THEN $7 ELSE c.profile_photo END
    FROM staff_accounts a WHERE a.business_id=$1 AND a.staff_id=$2 AND a.active
      AND (c.business_id,c.staff_id)=(a.account_business_id,a.account_staff_id)`,
    [user.businessId, user.staffId, name.trim(), phone !== undefined, phone?.trim() || null, photo !== undefined, image,
      description !== undefined, description?.trim() || null]);
  if (!rowCount) throw new BadRequestException();
}

export async function sendReset(db: PostgresConnection, user: StaffPrincipal, password: string, email: string,
  send = smtpEmail(process.env), base = process.env.POS_PLATFORM_WEB_BASE) {
  if (!send || !base) throw new ServiceUnavailableException();
  const url = new URL('/acceso/clave', base);
  if (url.username || url.password || !(url.protocol === 'https:'
    || (url.protocol === 'http:' && url.hostname === '127.0.0.1'))) throw new ServiceUnavailableException();
  const c = await account(db, user);
  const recipient = c.email ?? email.trim();
  if (!validEmail(recipient) || !await matchesStaffPassword(password, c)) throw new BadRequestException();
  const token = createOpaqueToken();
  url.hash = new URLSearchParams({ token }).toString();
  const { rowCount } = await db.query(`UPDATE staff_credentials SET reset_email=$3,
    reset_hash=$4, reset_until=clock_timestamp()+interval '2 hours'
    WHERE business_id=$1 AND staff_id=$2 AND password_hash=$5`,
    [c.business_id, c.staff_id, recipient, hashToken(token), c.hash]);
  if (!rowCount) throw new BadRequestException();
  try {
    await send(recipient, 'Cambia tu contraseña de AlPos Sistem',
      'Solicitaste cambiar la contraseña de ' + c.login + '. Este enlace sirve una vez durante dos horas.\n'
      + url.href + '\nSi no lo solicitaste, ignora el mensaje.');
  } catch {
    await db.query('UPDATE staff_credentials SET reset_hash=NULL,reset_email=NULL,reset_until=NULL WHERE reset_hash=$1',
      [hashToken(token)]);
    throw new ServiceUnavailableException();
  }
}

export async function resetPassword(db: PostgresConnection, token: string, password: string) {
  const invalid = new BadRequestException('Enlace o contraseña no válidos');
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw invalid;
  const key = hashToken(token);
  const valid = await db.query('SELECT 1 FROM staff_credentials WHERE reset_hash=$1 AND reset_until>clock_timestamp()', [key]);
  if (!valid.rowCount) throw invalid;
  const { salt, hash } = await hashNewStaffPassword(password).catch(error => {
    if (error instanceof RangeError) throw invalid;
    throw error;
  });
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`UPDATE staff_credentials SET password_hash=$2,password_salt=$3,
      verified_email=reset_email,reset_email=NULL,reset_hash=NULL,reset_until=NULL
      WHERE reset_hash=$1 AND reset_until>clock_timestamp() RETURNING business_id,staff_id`, [key, hash, salt]);
    if (!rows.length) throw invalid;
    await client.query(`UPDATE staff_sessions s SET revoked_at=clock_timestamp() FROM staff_accounts a
      WHERE (s.business_id,s.staff_id)=(a.business_id,a.staff_id) AND s.revoked_at IS NULL
      AND a.account_business_id=$1 AND a.account_staff_id=$2`, [rows[0].business_id, rows[0].staff_id]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
