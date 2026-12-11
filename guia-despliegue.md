# Despliegue de POS Abastos en una VPS

## Candidato de publicación

El flujo [CI y publicación](.github/workflows/ci-cd.yml) ejecuta las pruebas y
un arranque Compose en cada PR hacia `main`. Al integrar un cambio en
`main`, vuelve a verificarlo y publica API y web en GHCR con la misma etiqueta
`sha-<commit-completo>`. Despliega solo cuando el trabajo «Publicar imágenes
por commit» aparezca en verde. Registra el commit y la etiqueta anterior y
selecciona el commit publicado en el checkout de la VPS.

La publicación prepara las imágenes. El cambio de versión en la VPS es manual.
[Publicación en GitHub Container Registry](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images)

## Red y configuración

1. Instala Docker Engine y Compose v2 en la VPS Linux. Confirma con `uname -m`
   que sea `x86_64`, la arquitectura que publica este flujo. Apunta el dominio a la
   VPS. Usa el perfil NGINX descrito abajo y publica solo sus puertos 80/443.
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
   un registro del commit e imágenes de cada salida. El override versionado
   `compose.production.yaml` usa las imágenes publicadas y desactiva la
   excepción de cookies locales. En `pos.env` define `POS_IMAGE_TAG` con
   la etiqueta del trabajo aprobado. `POS_IMAGE_PREFIX` es opcional y
   predetermina a `ghcr.io/heber59/pos-abastos`.

[Docker Compose en producción](https://docs.docker.com/compose/how-tos/production/)

### Límites de acceso con NGINX en una VPS

Si NGINX recibe directamente el tráfico público, incluye `infra/nginx-pos-limits.conf`
en el bloque `http` y `infra/nginx-pos-proxy.conf` en el bloque `server` HTTPS
del dominio. Ajusta `proxy_pass` si elegiste otro puerto web. Define `server_name`
con el dominio canónico y usa un `default_server` separado para rechazar dominios
desconocidos. Usa el certificado del dominio y redirige su tráfico HTTP a HTTPS.
Si ya usas Caddy, aplica y verifica la misma política en el punto que recibe el
tráfico público antes de usar esa configuración en producción.

El límite inicial por IP y ruta es de 30 POST por minuto, con ráfaga de
12, para `/acceso` e `/invitacion`. Personal y operadores comparten el presupuesto
de `/acceso` por IP. Esa ruta también recibe el cierre de sesión y la creación de
vendedores. El proxy conserva el límite de la ruta anterior `/plataforma/login`
para compatibilidad. Valida la ráfaga si muchos equipos comparten una IP.
Las vistas GET y caja quedan fuera
del límite. Si hay un CDN o un proxy delante de NGINX, configura la IP real
solo desde las redes de ese intermediario confiable antes de usar la política.

Comprueba la configuración con `nginx -t` antes de recargar. Supervisa el
conteo de HTTP 429 mediante `pos-access-limits.log`. El registro contiene
fecha, estado y decisión. El límite sigue activo si reinicias Next o Nest
y se reinicia con el proceso principal de NGINX.
En preproducción, confirma que una ráfaga controlada supera el límite y devuelve
429, que un GET sigue disponible y que caja no comparte el límite.

[Límites de solicitudes en NGINX](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)

## Arranque y primera cuenta

Desde el checkout de la revisión aprobada, usa el mismo nombre de proyecto y
archivo de entorno para todas las operaciones:

Si ya existen los paquetes en GHCR y la publicación recibe un error de
permisos, revisa «Manage Actions access» en ambos paquetes y concede permiso
de escritura a este repositorio.
[Permisos de paquetes para GitHub Actions](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions)

```bash
# Solo si las imágenes son privadas. Usa una credencial de lectura de paquetes.
read -r -s -p 'Token de lectura de GHCR: ' ghcr_token; printf '\n'
printf '%s' "$ghcr_token" | docker login ghcr.io -u TU_USUARIO --password-stdin
unset ghcr_token
```

```sh
pos_compose() {
  docker compose -p pos-abastos --env-file /etc/pos-abastos/pos.env \
    -f compose.yaml -f compose.production.yaml "$@"
}
pos_compose config --quiet
pos_compose pull
pos_compose up -d --no-build --wait --wait-timeout 180
pos_compose ps -a
pos_compose logs database-roles migrate
curl --fail --silent --show-error http://127.0.0.1:3000/api/health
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
  `pg_dump -Fc --exclude-table-data=public.sale_transfer_photos` para excluir
  las fotos temporales de transferencias. Conserva también la configuración
  y cómo recrear los roles. Para recuperar cambios entre respaldos evalúa
  archivado de WAL y PITR. Los respaldos físicos y WAL pueden contener fotos
  hasta que caduque su propia retención. La API impide leer fotos vencidas
  en la base restaurada y las depura cuando inicia.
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

Desde el dominio HTTPS verifica el cierre de sesión, la cámara para una
transferencia, los permisos del vendedor y el registro de un préstamo.
En una actualización, prepara y verifica el respaldo antes de ejecutar
`pos_compose up`. Confirma el estado sano desde el dominio y revisa los
resultados de las migraciones antes de habilitar la operación.
