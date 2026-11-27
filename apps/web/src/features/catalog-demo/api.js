function endpoint(path = '') {
  const url = new URL('/demo/catalogo' + path, process.env.POS_DEMO_API_URL);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') {
    throw new Error('La API de la demo debe estar en el equipo local.');
  }
  return url;
}

export async function catalogRequest(path, options = {}) {
  const response = await fetch(endpoint(path), {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(4000),
    ...options,
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(Array.isArray(payload.message)
      ? payload.message.join(' ')
      : payload.message || 'No se pudo completar la operación.');
  }
  return payload;
}
