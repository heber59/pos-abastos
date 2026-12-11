# 0044 · Validación de la actualización de dependencias

Fecha: 2026-12-10. Rama `codex/verifica-actualizacion-gemini`.

Se conservaron Node.js 26.15.0 LTS, Next.js 16.5.1, Nodemailer 10.6.6,
`@types/node` 26.6.12 y Atkinson Hyperlegible Next 5.3.1. Bun 1.4.5 reproduce
las dos instalaciones con los lockfiles y `--frozen-lockfile`.
Node 26 cubre el mínimo declarado de Next.js y Nodemailer.

[Node.js 26.15.0](https://nodejs.org/en/blog/release/v26.15.0/) ·
[Next.js 16.5.1](https://github.com/vercel/next.js/releases/tag/v16.5.1) ·
[Requisitos de Next.js](https://nextjs.org/docs/app/getting-started/installation) ·
[Nodemailer 10.6.6](https://github.com/nodemailer/nodemailer/releases/tag/v10.6.6) ·
[Fontsource](https://fontsource.org/fonts/atkinson-hyperlegible-next/about)

Las imágenes del API y la web compilaron y arrancaron con Node.js 26.15.0
en Compose aislado. La ruta de salud web devolvió HTTP 200. En el árbol
completo pasaron 42 pruebas unitarias del API, cuatro web y 18 integraciones
PostgreSQL. La revisión humana de la actualización precede los cambios de
operación y préstamos. No se verificó entrega por SMTP real.
