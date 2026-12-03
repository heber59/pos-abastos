# Revisión previa a producción

Revisión independiente del 2 de diciembre de 2026 sobre `main` en
`9ae00f4`, el ajuste Compose del PR #47 y el panel en `1080366`.
Fue una revisión defensiva de código y pruebas existentes. La tabla registra
las observaciones originales y las comprobaciones necesarias.

| Prioridad | Hallazgo y decisión | Evidencia de cierre |
| --- | --- | --- |
| Alta | Compose reutiliza el rol inicial de PostgreSQL. Separar inicialización, migración y ejecución. | Confirmar que la API puede operar y carece de permisos para cambiar el esquema o truncar tablas. |
| Alta | La punta revisada del panel carece de adaptador de entrega y configuración completa de URLs en Compose. Integrar #47, SMTP autenticado con TLS y origen público. | En Compose aislado, recibir la invitación, aceptarla una vez, iniciar sesión y completar una venta. |
| Alta | El migrador comprueba hashes, pero admite números repetidos y archivos anteriores aplicados fuera de secuencia. Aplicar una validación explícita del orden. | Actualizar desde una copia poblada y verificar conteos, saldos e historial antes y después. |
| Media | La FK de aceptación identifica la invitación sin incluir el negocio. Añadir una FK compuesta por negocio e invitación. | Comprobar que la base conserva la relación entre invitación, negocio y aceptación. |
| Media | Varios montos tienen restricciones de signo sin una restricción explícita de finitud. Validar filas históricas y reforzar con una migración. | Verificar las restricciones para compras, ventas y abonos. |
| Media | La auditoría se centra en acceso. Registrar mutaciones acordadas de catálogo, compras y ventas con actor, negocio, fecha, referencia y resultado. | Comprobar que el panel filtra eventos por negocio y los registros carecen de secretos. |
| Media | Los límites de intentos se mantienen en memoria por proceso. Configurar límites de proxy y alertas. | Confirmar el control durante reinicios y el registro de saturación. |

Referencias de código: `compose.yaml`, `apps/api/scripts/migrate.mjs`,
`apps/api/src/operational-app.module.ts`, migraciones `003`, `009`, `011`,
`017` y `018`, y `credential-attempts.ts`.

Las consultas inspeccionadas parametrizan valores. El código separa las
sesiones del operador y del negocio, aplica cookies HttpOnly, protege tokens
de invitación con hash y consume invitaciones en transacción. Las ventas,
movimientos y abonos tienen controles de concurrencia y pruebas de
integración existentes. La revisión estática no certifica por sí sola el
aislamiento, la ausencia de inyección SQL ni la seguridad de la VPS.

## Evidencia del candidato de laboratorio

- #54 envió correo a un relay TLS sintético. La conexión con un certificado sin confianza se rechazó.
- #55 actualizó una base poblada de la migración 018 a la 019 y conservó un cliente creado antes del cambio. Un historial con hueco se rechazó y la segunda ejecución quedó al día.
- Con #47 y #48–#56 en un proyecto Compose aislado, Chrome completó el acceso del operador, la invitación capturada, la aceptación HTTPS y el acceso del administrador. La sesión de comercio usó una cookie `__Host` con `Secure`, `HttpOnly` y `SameSite=Lax`. El administrador no pudo entrar al panel global. Se verificaron el filtro por negocio y el retiro del token de la URL.
- El vendedor confirmó una venta en efectivo de 2,5 kg por 7.500 tras una compra de 10 kg. Al reiniciar web, API y PostgreSQL, el recibo conservó el importe y la fecha, y el stock quedó en 7,5 kg. El rol de la API pudo anexar eventos de acceso y PostgreSQL rechazó el borrado de auditoría y la creación de tablas.
- Se restauró un respaldo de laboratorio mediante `pg_restore --exit-on-error --single-transaction`. Coincidieron conteos de ventas, compras, stock, auditoría y migraciones, además de totales y saldos. El destino fue una base separada dentro del clúster de prueba.

## Pendiente antes de producción

Integración humana de los PR, validación en el dominio definitivo y prueba controlada del proveedor de correo elegido. Quedan pendientes los eventos de mutaciones operativas y los límites persistentes o del proxy señalados en la revisión. El alcance validado corresponde a invitación y caja en efectivo con datos ficticios.
