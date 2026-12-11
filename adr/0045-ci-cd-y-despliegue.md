# 0045 · CI, publicación y despliegue

Fecha: 2026-12-11. Rama `codex/vendedores-prestamos-ci`.

GitHub Actions valida los PR hacia main con los runtimes del Dockerfile,
PostgreSQL descartable y un arranque del Compose de producción. Al
integrar en main, la publicación envía API y web a GHCR con una etiqueta
común por commit. La VPS descarga esa revisión con un override versionado.
El operador humano controla el respaldo, la aprobación y el arranque.

Se verificaron 42 pruebas unitarias de API, cinco web y 18 integraciones
PostgreSQL, además de la compilación de las imágenes locales y migraciones.
Quedan pendientes la primera publicación desde main y la aceptación
en la VPS con HTTPS y el proveedor SMTP real.

[Guía de despliegue](../guia-despliegue.md) ·
[GitHub Packages](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images) ·
[Docker Compose en producción](https://docs.docker.com/compose/how-tos/production/)
