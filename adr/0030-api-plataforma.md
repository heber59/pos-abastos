# 0030 · API privada de plataforma

- Fecha: 2026-12-02.
- Rol: desarrollo de API.
- Rama: `feat/plataforma-api-panel`.
- Siguiente responsable: evaluación independiente.

El módulo operativo expone `POST`, `GET` y `DELETE /plataforma/sesion`
para el operador. Las rutas privadas requieren el token Bearer de plataforma
y revalidan la sesión. Las respuestas usan `Cache-Control: no-store`.

`GET /plataforma/negocios` admite `after` y `limit`. Devuelve identificador,
nombre, estado y cursor. `GET /plataforma/auditoria` admite `businessId`,
`before` y `limit`. Las respuestas omiten las direcciones de correo y los
secretos. El operador puede registrar un negocio e invitar, reenviar o
revocar mediante `POST /plataforma/negocios`, `POST /plataforma/negocios/:id/reenviar`
y `POST /plataforma/negocios/:id/revocar`.

La entrega usa un puerto inyectado. Con `POS_PLATFORM_WEB_BASE` se configura
el origen confiable. Las operaciones que entregan invitaciones responden
503 antes de guardar si el módulo carece de adaptador. La captura de mensajes
existe solo en la prueba HTTP.

`POST /plataforma/invitaciones/aceptar` recibe el token y la nueva credencial.
Al aceptar devuelve `{ "next": "/acceso" }`. El inicio de sesión y la
aceptación limitan intentos y concurrencia por proceso. El token de invitación
se convierte en hash para la clave del limitador.

La auditoría consultable registra intentos de inicio de sesión. El registro,
reenvío y revocación dejan su estado en el historial de invitaciones. La
aceptación también deja un evento de creación de personal. La unión de
estas trazas en un historial uniforme queda pendiente.

Pasaron la compilación, 38 pruebas unitarias y 17 integraciones PostgreSQL
19.0. La prueba HTTP usó un puerto temporal y comprobó la separación de
sesiones, la aceptación, el inicio del nuevo administrador y que el módulo
operativo sin adaptador devuelve 503 sin crear el negocio.
