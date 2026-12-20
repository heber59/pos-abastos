# AlPos Sistem · Contenido público, precios y rastreo

2026-12-20 · Coordinación, desarrollo y revisión visual. Rama codex/pos-fruver-precios.
Leídos AGENTS.md, flow.md, los Markdown raíz, pos-desarrollo, pos-revision,
el acuerdo de UX y privacidad-y-buscadores. Alcance comercial de HU-02, 03, 04 y 05.

La portada destaca fruver, plazas de mercado y tiendas de barrio en Colombia.
Las páginas /pos-para-fruver y /ventas-por-kilo responden las dos preguntas
con ejemplos de inventario y cobro. /precios presenta la mensualidad de
69.900 COP y la visita opcional de 599.900 COP adicionales por una vez.
Ambas ofertas se declaran por separado. No se implementan cobros.

## Verificación

La primera compilación detectó una colisión con el formateador de la demo.
Tras separar los nombres pasaron bun run build y 24 pruebas en apps/web.
Con la compilación local se verificaron las cinco URL comerciales del XML,
HTTP 200, canonical, index y follow, enlaces y precios. Revisión en Chrome a
340 px con acceso visible en las tres páginas. Los borradores legales siguen
excluidos. Esta entrega no depende de la rama de impresión.

## Alcance de la comprobación de producción

En /, /sistema-pos, /robots.txt y /sitemap.xml se obtuvo 200 y contenido
esperado en las 24 combinaciones con nombres Googlebot, bingbot, OAI-SearchBot,
ChatGPT-User, DuckDuckBot y GoogleOther. El robots publicado permite las páginas
públicas y excluye /api/. Las plantillas Nginx solo aplican el límite observado
a POST de acceso. No se modificó el firewall ni se crearon excepciones por nombre.

No se dispone de registros del servidor ni del panel de firewall. Estos GET
no acreditan la procedencia de los rastreadores. Tras el despliegue comprobar
las URL nuevas y contrastar IP y códigos de respuesta en el servidor con
[Google](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests),
[Bing](https://www.bing.com/webmasters/help/verify-bingbot-2195837f) y
[OpenAI](https://developers.openai.com/api/docs/bots). Pendiente revisión
independiente, integración humana y comprobación de indexación en Search Console.
