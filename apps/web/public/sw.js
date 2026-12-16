// Solo una navegación completa puede recibir esta respuesta. Nunca se guardan
// pantallas privadas, llamadas a la API, recibos ni solicitudes de escritura.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
<html lang="es-CO">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Sin conexión · AlPos Sistem</title>
  <style>
    body{font:1.1rem/1.55 system-ui;margin:0;background:#edf5ee;color:#123923}
    main{max-width:28rem;margin:12vh auto;padding:2rem}
    a{display:inline-block;background:#195733;color:white;padding:.8rem 1rem;border-radius:.6rem}
  </style>
</head>
<body><main>
  <strong>AlPos Sistem</strong>
  <h1>No pudimos conectar</h1>
  <p>Revisa tu conexión a internet y vuelve a abrir AlPos.</p>
  <p>Si estabas confirmando un cobro, comprueba si quedó registrado antes de repetirlo.</p>
  <a href="/acceso">Volver a AlPos</a>
</main></body></html>`, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'X-Robots-Tag': 'noindex',
    },
  })));
});
