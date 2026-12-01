import { operationalRequest, sessionCookie } from '../../../../../features/access/server';

export async function GET(_, { params }) {
  const { token } = await sessionCookie();
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  if (!token) return new Response(null, { status: 401, headers });
  const { id } = await params;
  const result = await operationalRequest('/caja/productos/' + encodeURIComponent(id) + '/imagen', { token });
  if (!result?.ok) return new Response(null, { status: result?.status ?? 503, headers });
  const image = await result.json().catch(() => null);
  if (!image || !['image/jpeg', 'image/png', 'image/webp'].includes(image.contentType)) {
    return new Response(null, { status: 502, headers });
  }
  return new Response(Buffer.from(image.data, 'base64'), {
    headers: { ...headers, 'Content-Type': image.contentType },
  });
}
