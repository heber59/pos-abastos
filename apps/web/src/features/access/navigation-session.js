import 'server-only';

import { cache } from 'react';
import { readStaffSession, sessionCookie } from './server';
import { readPlatformSession } from '../platform/server';

export const readNavigationSession = cache(async () => {
  if (!process.env.POS_OPERATIONAL_API_URL) return null;
  const [staff, platform] = await Promise.all([
    sessionCookie().then(({ token }) => readStaffSession(token)),
    readPlatformSession(),
  ]);
  if (platform.kind === 'active') return { scope: 'platform', home: '/plataforma' };
  if (staff.kind === 'active') {
    return { scope: 'staff', home: staff.role === 'administrator' ? '/negocio' : '/caja' };
  }
  return null;
});
