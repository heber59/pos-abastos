# 0015 · Arranque local con Docker Compose

- Fecha: 2026-11-29.
- Rol: desarrollo de infraestructura.
- Rama: `feat/docker-compose-pos`.
- Siguiente responsable: evaluación independiente.

El [arranque local](../README.md#con-docker-compose) usa una sola carpeta
con [Compose](../compose.yaml). El servicio PostgreSQL conserva sus datos en
un volumen. Un contenedor de migraciones espera al servidor, aplica los
archivos SQL en orden y termina antes de iniciar la API. Compose inicia
la web cuando la API responde en `/health` y PostgreSQL acepta una consulta.

Solo la web publica un puerto del equipo, en `127.0.0.1:3000`. La API
comparte una red con la web y una red privada con PostgreSQL. Las variables
de acceso a PostgreSQL quedan en la API y el migrador. La plantilla de
entorno usa una contraseña vacía que el operador completa en el archivo
local ignorado por Git. El arranque en contenedor usa el modo normal.
La demo sigue limitada a la interfaz local cuando se activa explícitamente
fuera de producción.

El [migrador](../apps/api/scripts/migrate.mjs) serializa las ejecuciones
mediante un bloqueo de sesión de PostgreSQL. Cada archivo y su registro
se confirman juntos. Usa una suma SHA-256 con fin de línea normalizado
para omitir migraciones aplicadas y detectar archivos cambiados.

## Fuentes y versiones

Se conservaron los runtimes y dependencias fijados para reproducir la
compilación. Las imágenes usan las versiones compatibles del repositorio.

- Node.js 26.13.1 LTS. [Publicación de Node.js](https://nodejs.org/en/blog/release/v26.13.1)
  y [etiquetas de imagen oficial](https://hub.docker.com/_/node/tags?name=26.13.1-bookworm-slim).
- Bun 1.4.5 instala los archivos de bloqueo. [Publicación de Bun](https://bun.com/blog/release-notes/bun-v1.4.5)
  y [etiquetas de Oven](https://hub.docker.com/r/oven/bun/tags?name=1.4.5-debian).
- PostgreSQL 19.0. [Imagen oficial, almacenamiento y variables](https://hub.docker.com/_/postgres)
  y [bloqueos de sesión](https://www.postgresql.org/docs/19/explicit-locking.html).
- Compose espera dependencias sanas y trabajos terminados.
  [Orden de arranque en Compose](https://docs.docker.com/compose/how-tos/startup-order/).

## Verificación

Se aplicaron AGENTS.md, flow.md y las skills de desarrollo y dependencias.
`config --quiet` pasó con el binario oficial de Compose 5.8.1, verificado
por SHA-256 y ejecutado desde una carpeta temporal. Las dos instalaciones
congeladas, la compilación web y las 35 pruebas unitarias de la API pasaron
fuera de contenedores.

Con PostgreSQL 19.0 local aislado, dos arranques simultáneos y una
repetición dejaron 11 migraciones aplicadas una sola vez. Una migración
inválida de prueba revirtió su cambio y su registro. El clúster temporal
se apagó al finalizar. La máquina carece de Docker Engine operativo.
Quedan pendientes la compilación de imágenes y el arranque integrado
con Docker.

### Evaluación independiente

El 2026-11-29, evaluación revisó `50f222e` conforme a AGENTS.md, flow.md
y las skills de revisión y dependencias. En una copia limpia, ambas
instalaciones congeladas conservaron sus archivos de bloqueo. Compilaron
la API y la web y aprobaron las 35 pruebas unitarias de la API.

El binario de Compose 5.8.1 coincidió con la suma SHA-256 de la
publicación y `config --quiet` pasó con credenciales ficticias.
Se revisaron el puerto local de la web, las redes separadas, el volumen
de PostgreSQL, la exclusión de archivos de entorno y el orden de arranque.
En PostgreSQL 19.0 local aislado, dos migradores concurrentes y una nueva
ejecución dejaron 11 registros de migración. Al fallar una migración de
prueba, se revirtieron su tabla y su registro. El clúster se detuvo al
finalizar.

Se aprueba el alcance verificado para revisión humana. El build de
imágenes, los healthchecks en contenedores y el arranque completo quedan
pendientes de Docker Engine.
