# Despliegue de POS Abastos en una VPS

## Candidato de publicación

Usa una revisión que incluya Compose, la conexión web/API, el panel, el correo
y las correcciones aprobadas. El candidato de laboratorio combina #47 con
la cadena #48–#56. Los PR requieren integración humana antes de desplegar
una revisión única. Consulta [la revisión y evidencia](revision-preproduccion.md).

## Red y configuración

1. Instala Docker Engine y Compose v2 en la VPS Linux. Apunta el dominio a la
   VPS. Usa un proxy HTTPS como Caddy y publica solo sus puertos 80/443.
   Mantén SSH restringido y el puerto 3000 ligado a `127.0.0.1`. API y
   PostgreSQL se comunican por redes privadas de Compose.
2. Compose configura en el servidor web `POS_OPERATIONAL_API_URL=http://api:3001`.
   Define `POS_PLATFORM_WEB_BASE` con el origen HTTPS público. Desactiva la
   excepción local `POS_OPERATIONAL_DEV_ORIGIN` mediante el override indicado abajo.
3. Conserva los secretos fuera de Git, por ejemplo en
   `/etc/pos-abastos/pos.env` con permisos 0600. Usa las variables del
   `.env.example` del candidato. Configura contraseñas distintas para el rol
   inicial y los roles de migración, ejecución y aprovisionamiento. Usa
   el proveedor SMTP aprobado con autenticación y TLS (`starttls` o `implicit`).
   Verifica su dominio y excluye tokens y contraseñas de los registros.
4. Mantén un nombre de proyecto Compose estable, un volumen persistente y
   un registro del commit e imágenes de cada salida. Usa el archivo de
   producción aprobado si la entrega incluye un override.

Ejemplo de Caddyfile, con el dominio de la instalación:

```caddyfile
pos.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

[Docker Compose en producción](https://docs.docker.com/compose/how-tos/production/) ·
[HTTPS de Caddy](https://caddyserver.com/docs/automatic-https)

Guarda este override como `compose.production.yaml` en el checkout de la VPS.

```yaml
services:
  web:
    environment:
      POS_OPERATIONAL_DEV_ORIGIN: ""
```

## Arranque y primera cuenta

Desde el checkout de la revisión aprobada, usa el mismo nombre de proyecto y
archivo de entorno para todas las operaciones:

```sh
pos_compose() {
  docker compose -p pos-abastos --env-file /etc/pos-abastos/pos.env \
    -f compose.yaml -f compose.production.yaml "$@"
}
pos_compose config --quiet
pos_compose up -d --build --wait
pos_compose ps -a
pos_compose logs database-roles migrate
```

Confirma que `database-roles` y `migrate` salgan en 0 y que web,
API y PostgreSQL estén sanos. Conserva el historial de migraciones y no
edites SQL que ya se aplicó. Los valores de inicialización de PostgreSQL
no cambian las credenciales de un volumen existente.

Con el servicio `platform-operator` del candidato, aprovisiona la cuenta de
operador una sola vez desde las variables temporales de configuración.
Usa `pos_compose --profile operador run --rm --no-deps platform-operator`.
Retira su contraseña del entorno de arranque normal tras el alta. Inicia
sesión, crea el negocio e invita al administrador desde el panel. Comprueba
entrega, aceptación de un solo uso y acceso desde la URL habitual.

## Respaldo, restauración y recuperación

- Acuerda con el negocio cuántos datos puede perder y cuánto tiempo puede
  estar fuera de servicio. Haz un respaldo cifrado fuera de la VPS y uno
  antes de cada cambio de versión. Para un respaldo lógico usa
  `pg_dump -Fc`. Conserva también la configuración y cómo recrear los roles.
  Para recuperar cambios entre respaldos, evalúa archivado de WAL y PITR.
- Ensaya `pg_restore --exit-on-error --single-transaction` en una base
  aislada. Verifica permisos, una venta, su abono, existencias y auditoría.
  Configura alertas de servicio, disco y antigüedad del respaldo.
- Si el esquema sigue siendo compatible, vuelve a las imágenes previas
  conservando la base y evitando volver a ejecutar migraciones antiguas.
  Si es incompatible, detén escrituras y prioriza una corrección hacia
  delante. Una restauración usa un volumen nuevo y requiere recuperar o
  conciliar las operaciones posteriores al respaldo.

[pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html) ·
[pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html)

## Aceptación

En el mismo candidato, verifica invitación por correo, alta de vendedor,
compra, stock, venta y relectura de recibo tras reiniciar. Comprueba
aislamiento entre negocios, separación del panel de plataforma, puertos
privados, permisos mínimos de la API y restauración ensayada. Registra
resultados, commit y responsables en el ADR antes de publicar.
