# 0005 · Base local de la API

- Fecha: 2026-11-27.
- Rol: desarrollo de API.
- Rama: `feat/base-api-nestjs`.
- HU relacionada: HU-01, como preparación técnica.
- Estado: en revisión.

## Decisión

El primer incremento agrega el servicio NestJS y una ruta de salud local para
comprobar la instalación, compilación y arranque. Se usa el adaptador oficial
para `node:http`, recomendado por NestJS para aplicaciones nuevas, y se
mantiene un archivo de bloqueo de Bun en la aplicación. Bun se usa como
gestor de paquetes. Su archivo de bloqueo en texto cabe en el límite del PR;
la prueba inicial con pnpm produjo 1.170 líneas solo en el archivo de bloqueo.

## Fuentes y versiones

- Node.js 26.13.1 es la versión LTS más reciente de la línea Lithium.
  [Publicación oficial](https://nodejs.org/en/blog/release/v26.13.1)
- NestJS 12.6.3 es la versión estable elegida. Node.js 26 satisface los
  requisitos del framework y el adaptador usa las versiones alineadas de Nest.
  [Versiones de NestJS](https://github.com/nestjs/nest/releases/tag/v12.6.3)
  [Requisitos y adaptadores](https://docs.nestjs.com/first-steps)
- Bun 1.4.5 es la versión estable elegida para instalar y resolver paquetes.
  [Publicación oficial](https://bun.com/blog/release-notes/bun-v1.4.5)
  [Archivo de bloqueo](https://bun.com/docs/pm/lockfile)
- TypeScript 7.0.2 es la versión estable elegida para compilar la API.
  [Publicación oficial](https://github.com/microsoft/TypeScript/releases/tag/v7.0.2)
- Los paquetes `reflect-metadata` 0.2.2 y `rxjs` 7.8.2 satisfacen las
  dependencias declaradas de NestJS. Los tipos de Node.js están en la línea 26.
  [NestJS Core en el registro](https://www.npmjs.com/package/@nestjs/core/v/12.6.3)
  [Tipos de Node.js](https://www.npmjs.com/package/@types/node/v/26.6.11)

## Verificación de desarrollo

En Windows con Node.js 26.13.1 y Bun 1.4.5 se reinstalaron las dependencias
con `bun install --frozen-lockfile` desde un directorio sin
`node_modules`. El hash de `bun.lock` se conservó. `bun run build`
terminó correctamente y `node dist/main.js` arrancó en la interfaz
local. `GET /health` devolvió HTTP 200 con `{"status":"ok"}`, y
`GET /inexistente` devolvió HTTP 404.

## Traspaso

Desarrollo leyó AGENTS.md, flow.md y las skills de desarrollo y dependencias.
El siguiente responsable es evaluación independiente. La entrega no incluye
pantallas, por lo que la revisión de UX/UI se activa al incorporar interfaz.

El responsable de HU confirmó que este incremento deja HU-01 pendiente y
conserva sus criterios. El catálogo puede avanzar en otra entrega. Antes de
implementar inventario se confirmará si el negocio distingue costales cerrados
de peso suelto.
