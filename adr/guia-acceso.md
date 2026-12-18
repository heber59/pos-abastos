# HU-03 · Guía pública y acceso en móvil

2026-12-18 · Coordinación y desarrollo · codex/guia-acceso

Leídos AGENTS.md, flow.md, los Markdown raíz, pos-desarrollo y pos-revision.
GET público devolvió 500 y DYNAMIC_SERVER_USAGE en /sistema-pos, 200 en /.
La cabecera consulta cookies según el entorno de ejecución. Renderizar el layout
por petición evita reutilizar una página estática generada sin API. El acceso
ocupa una fila con el control de tema en móvil. El login permite revelar la clave.

En apps/web pasaron bun run build y 20 pruebas. Con la compilación hecha sin API
y POS_OPERATIONAL_API_URL local al arrancar, GET /, /sistema-pos y /acceso
respondieron 200. Se verificaron enlaces y control de contraseña en HTML.
Pendientes revisión UX en teléfono, evaluación independiente, revisión humana y
verificación en producción tras despliegue. Sin acceso a registros del servidor.
