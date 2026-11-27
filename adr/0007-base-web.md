# 0007 · Base web de POS Abastos

- Fecha: 2026-11-27.
- Rol: desarrollo web.
- Rama: `feat/base-web-pos`.
- HU relacionadas: HU-01 y HU-03, como preparación técnica.
- Estado: evaluación técnica y UX/UI aprobadas, pendiente de revisión humana.

## Alcance

La base Next.js cubre la bienvenida responsive y parte del
[acuerdo de UX/UI](0003-fundamentos-ux-ui.md).
Usa el tema Neutro y la fuente Atkinson Hyperlegible Next, servida como
recurso local de la aplicación. El modo sigue al dispositivo mientras el
usuario no haya elegido otro en la barra. Se aplica la elección guardada
antes de dibujar la página y se conserva al recargar.

Las paletas adicionales, la marca del negocio y la navegación por permisos
se incorporarán en entregas posteriores con sus contratos reales. Las
historias siguen abiertas.

## Versiones

- Next.js 16.4.6 pertenece a la línea LTS activa. El paquete declara
  Node.js 20.9.0 o superior y es compatible con React 19.
  [Soporte oficial](https://nextjs.org/support-policy),
  [publicación](https://github.com/vercel/next.js/releases/tag/v16.4.6) y
  [metadatos publicados](https://registry.npmjs.org/next/16.4.6).
- React y React DOM 19.3.1 son las versiones estables alineadas.
  [Publicación oficial](https://github.com/facebook/react/releases/tag/v19.3.1).
- Node.js 26.13.1 corresponde a la línea LTS vigente y Bun 1.4.5 es
  la versión estable usada como gestor, igual que en la API.
  [Publicación de Node.js](https://nodejs.org/en/blog/release/v26.13.1),
  [publicación de Bun](https://bun.com/blog/release-notes/bun-v1.4.5).
- Atkinson Hyperlegible Next usa la versión estable 5.3.0 de Fontsource con
  licencia OFL-1.1. [Ficha del proyecto](https://fontsource.org/fonts/atkinson-hyperlegible-next/about)
  y [paquete publicado](https://www.npmjs.com/package/@fontsource/atkinson-hyperlegible-next/v/5.3.0).

## Verificación y traspaso

- `bun install --frozen-lockfile` conservó el hash de `bun.lock` y
  `bun run build` completó la compilación con las versiones indicadas.
- El servidor de producción respondió 200 en `/` y 404 en `/inexistente`.
- En Chromium se probó un ancho de 1280 px con sistema claro y uno de
  320 px con sistema oscuro. Se verificó la descarga de la fuente local,
  la ausencia de desplazamiento horizontal, el foco visible con Tab, el
  cambio con Enter y la persistencia al recargar. Sin errores de página.
- Desarrollo confirmó lectura de AGENTS.md, flow.md y las skills de
  desarrollo y dependencias. Pasa a evaluación independiente y revisión UX/UI.

## Evaluación independiente

- La revisión técnica repitió desde una copia limpia del commit `6672647`
  la instalación congelada y el build de producción en Windows con Node.js
  26.13.1 y Bun 1.4.5. El hash del bloqueo se conservó, la portada respondió
  HTTP 200 y una ruta inexistente respondió HTTP 404. Las versiones coinciden
  con las fuentes registradas.
- UX/UI probó Chrome en producción local a 1280 px en claro y 320 px en oscuro.
  Verificó Atkinson, ausencia de desbordamiento horizontal, un botón de 44 px,
  foco visible con Tab, cambio de modo con Enter y persistencia al recargar.
  El menor contraste de texto medido fue 8,45:1 y el de foco 15,63:1.
  La revisión cubrió el tema Neutro disponible en esta entrega.

La coordinación entrega esta rama para revisión humana. Las paletas adicionales
y la navegación autenticada quedan para sus propias entregas.
