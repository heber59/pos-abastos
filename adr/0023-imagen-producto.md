# 0023 · Imagen de producto por negocio

- Fecha: 2026-12-01.
- Rol: desarrollo de API.
- Historia: [HU-01](HU-01-seguimiento.md).
- Siguiente responsable: evaluación independiente.

La [migración 014](../apps/api/src/database/migrations/014-product-images.sql)
vincula una imagen por producto con la clave compuesta del catálogo.
PostgreSQL guarda el archivo binario y su tipo.

Un administrador puede guardar o reemplazar una imagen mediante
`PUT /caja/productos/:id/imagen`. El cuerpo JSON acepta `contentType` y
`data` en base64 canónico, con un máximo de 65.536 bytes decodificados.
Se comprueban las firmas de JPEG, PNG y WebP. La operación recibe datos
locales de imagen y responde 204.

`GET /caja/productos/:id/imagen` devuelve `{contentType,data}` al personal
del negocio. Las imágenes ausentes o ajenas tienen respuesta 404. Estas
rutas usan `Cache-Control: no-store`. El listado incorpora `hasImage`
como booleano y permite pedir el archivo por separado.

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo. Pasaron la
compilación, 38 pruebas unitarias y 14 integraciones PostgreSQL 19.0.
El recorrido HTTP comprobó carga, reemplazo, relectura por el vendedor,
aislamiento, rechazo por formato y tamaño, y listado sin bytes de imagen.
El clúster temporal se detuvo al terminar.
