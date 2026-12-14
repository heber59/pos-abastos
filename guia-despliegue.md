# Despliegue de POS Abastos en una VPS

## Candidato de publicación

El flujo [CI y publicación](.github/workflows/ci-cd.yml) ejecuta las pruebas y
un arranque Compose en cada PR hacia `main`. Al integrar un cambio en
`main`, vuelve a verificarlo y publica API y web en GHCR con la misma etiqueta
`sha-<commit-completo>`. Con producción habilitada, GitHub Actions actualiza
la VPS por SSH después de publicar ambas imágenes. Para el primer arranque
manual, selecciona el commit publicado en el checkout de la VPS.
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

## Activar las actualizaciones desde `main`

El despliegue automático requiere que el primer arranque manual esté sano y
que `POS_PLATFORM_WEB_BASE` en `/etc/pos-abastos/pos.env` apunte al dominio
HTTPS que devuelve `200` en `/api/health`. Conserva el checkout inicial en
`/opt/pos-abastos` y el nombre de proyecto Compose `pos-abastos`.

```sh
curl -fsS -o /dev/null -w 'HTTP %{http_code}\n' https://DOMINIO_DEL_POS/api/health
```

1. Confirma que «Publicar imágenes por commit» pueda subir ambos paquetes
   a GHCR. Si son privados, autentica también en GHCR al usuario `root`
   de la VPS con `sudo docker login` y una credencial de solo lectura. El
   script usa Docker como `root` y lee las credenciales de ese usuario.
2. Después de integrar el workflow, extrae el lanzador de la revisión
   aprobada de `main` e instálalo como `root`. El lanzador acepta el SHA por la
   entrada estándar, comprueba que coincide con `main` en GitHub y descarga
   el script de despliegue de ese commit.

   ```sh
   cd /opt/pos-abastos &&
     git fetch origin main &&
     deploy_dispatch=$(mktemp) &&
     git show FETCH_HEAD:infra/pos-abastos-dispatch > "$deploy_dispatch" &&
     sudo install -o root -g root -m 0755 "$deploy_dispatch" /usr/local/sbin/pos-abastos-dispatch
   if [ -n "${deploy_dispatch:-}" ]; then rm -f "$deploy_dispatch"; fi
   ```

3. Genera en tu equipo una clave SSH Ed25519 dedicada para GitHub Actions
   con `ssh-keygen -t ed25519 -C 'pos-abastos-github-actions' -f ~/.ssh/pos-abastos-actions`.
   Deja la frase de contraseña vacía para la conexión automatizada y guarda
   la clave privada completa en el secreto de Actions. Instala solo la parte
   pública en `authorized_keys` de una cuenta dedicada de la VPS, por
   ejemplo `pos-deploy`. Agrega el prefijo de restricciones y comando
   obligatorio a la misma línea de la clave pública.

   Desde un PowerShell de 32 bits en Windows de 64 bits, usa la ruta
   `Sysnative` si `ssh-keygen` ya está instalado pero no aparece en el `PATH`.

   ```powershell
   & "$env:WINDIR\Sysnative\OpenSSH\ssh-keygen.exe" -t ed25519 -C 'pos-abastos-github-actions' -f "$env:USERPROFILE\.ssh\pos-abastos-actions"
   Get-Content "$env:USERPROFILE\.ssh\pos-abastos-actions.pub"
   ```

   ```sh
   sudo adduser --disabled-password --gecos '' pos-deploy
   sudo install -d -m 0700 -o pos-deploy -g pos-deploy /home/pos-deploy/.ssh
   sudoedit /home/pos-deploy/.ssh/authorized_keys
   ```

   ```text
   restrict,command="sudo -n /usr/local/sbin/pos-abastos-dispatch" ssh-ed25519 CLAVE_PUBLICA
   ```

   Después de guardar, ejecuta `sudo chown pos-deploy:pos-deploy /home/pos-deploy/.ssh/authorized_keys`
   y `sudo chmod 0600 /home/pos-deploy/.ssh/authorized_keys`.

   Concede a esa cuenta permiso únicamente para ejecutar el lanzador sin
   argumentos. Edita la regla con
   `sudo visudo -f /etc/sudoers.d/pos-deploy`.

   ```sudoers
   pos-deploy ALL=(root) NOPASSWD: /usr/local/sbin/pos-abastos-dispatch ""
   ```

   El lanzador ejecuta con privilegios el script de despliegue de `main`.
   Protege los cambios a esa rama y mantén la clave privada fuera de Git.
4. Desde la consola de la VPS, obtén su clave pública de host con
   `cat /etc/ssh/ssh_host_ed25519_key.pub` y su huella con
   `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Prepara una línea
   `<host> ssh-ed25519 <clave-pública>` con el host exacto que usará
   Actions. Usa el material verificado en la VPS para autenticar el servidor.
5. En GitHub, abre **Settings → Environments → production** y permite
   despliegues desde `main`. Configura las siguientes variables y secretos.

   | Tipo | Nombre | Valor |
   | --- | --- | --- |
   | Variable de entorno | `VPS_SSH_HOST` | IPv4 o nombre SSH de la VPS |
   | Variable de entorno | `VPS_SSH_USER` | Cuenta dedicada de despliegue |
   | Secreto de entorno | `VPS_SSH_KEY` | Clave privada dedicada completa |
   | Secreto de entorno | `VPS_SSH_KNOWN_HOSTS` | Línea de clave de host verificada |
   | Variable de repositorio | `PRODUCTION_DEPLOY_ENABLED` | `true` cuando el entorno esté listo |

6. Cuando el workflow esté en `main` y el entorno listo, activa la variable
   de repositorio en **Settings → Secrets and variables → Actions → Variables**.
   Los siguientes cambios en `main` desplegarán automáticamente. También
   puedes ejecutar el workflow desde **Actions → Run workflow** seleccionando
   `main` para desplegar la versión actual.

Cada actualización guarda un respaldo lógico local en
`/var/backups/pos-abastos`, prepara el Compose del commit en
`/opt/pos-abastos-releases` y usa el mismo volumen de PostgreSQL. El script
comprueba la salud local y la URL HTTPS antes de registrar la etiqueta en
`pos.env`. Las revisiones de Compose quedan fuera del checkout inicial.
Para intervenir manualmente usa los archivos Compose de la revisión en
servicio y mantén el nombre de proyecto `pos-abastos`.
El copiado fuera de la VPS se realiza por separado. Conserva allí una copia
cifrada de los respaldos y define su
retención según el espacio y las necesidades del negocio.

Si el despliegue falla y el registro de migraciones sigue igual, el script
intenta levantar la API y la web anteriores. Si cambió el registro de
migraciones, o si falla la recuperación, el marcador
`/opt/pos-abastos-releases/needs-recovery` detiene los siguientes despliegues.
Revisa el log de Actions y la base antes de decidir entre aplicar una
corrección o restaurar. Retira el marcador solo tras verificar la salud del
POS y conciliar la revisión activa con `pos.env`.

[Configurar el entorno en GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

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
En una actualización manual, prepara y verifica el respaldo antes de ejecutar
`pos_compose up`. En una actualización automática, confirma el resultado del
trabajo de producción en Actions y el estado sano desde el dominio.
