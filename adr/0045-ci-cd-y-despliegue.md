# 0045 · CI, publicación y despliegue

Fecha: 2026-12-11. Rama `codex/vendedores-prestamos-ci`.

GitHub Actions valida los PR hacia main con los runtimes del Dockerfile,
PostgreSQL descartable y un arranque del Compose de producción. Al
integrar en main, la publicación envía API y web a GHCR con una etiqueta
común por commit. La VPS descarga esa revisión con un override versionado.
El arranque inicial se realiza de forma manual.

Se verificaron 42 pruebas unitarias de API, cinco web y 18 integraciones
PostgreSQL, además de la compilación de las imágenes locales y migraciones.

## Actualizaciones automáticas de producción

Fecha: 2026-12-14. Rama `codex/despliegue-produccion`.

Cuando el entorno `production` se habilita, GitHub Actions publica las dos
imágenes de la revisión verificada y solicita su despliegue por SSH. La
clave dedicada tiene un comando forzado con permisos limitados al lanzador
instalado por el administrador. El lanzador verifica que el SHA solicitado
corresponde a `main` y ejecuta el script de esa revisión. Los datos y las
credenciales de la aplicación residen en la VPS.

Se conserva un respaldo lógico local antes de las migraciones, y se
verifica la disponibilidad local y HTTPS antes de registrar la revisión.
Si el registro de migraciones conserva su estado, se puede recuperar la API
y la web de la versión previa. Una migración aplicada o una recuperación
fallida requiere intervención antes del siguiente despliegue.

En revisión independiente, un Compose descartable aplicó 28 migraciones y
respondió HTTP 200. `pg_restore --list` confirmó que el respaldo contenía el
registro de migraciones y excluía los datos de fotos de transferencias.
La validación de sintaxis de ambos scripts Bash y la lectura del workflow
pasaron. Queda pendiente configurar las credenciales y verificar el
despliegue y la recuperación en la VPS.

[PR #85](https://github.com/heber59/pos-abastos/pull/85) ·
[Guía de despliegue](https://github.com/heber59/pos-abastos/blob/ee21678e08eec1e67db05391534ba22391b0511e/guia-despliegue.md) ·
[GitHub Packages](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images) ·
[Docker Compose en producción](https://docs.docker.com/compose/how-tos/production/)
