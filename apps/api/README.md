# API de POS Abastos

Se requiere Node.js 26 (LTS, desde 26.13.1) y Bun 1.4.5 como gestor de
paquetes. El servicio se ejecuta con Node.js.
Desde la raíz del repositorio:

```sh
cd apps/api
bun install --frozen-lockfile
bun run build
node dist/main.js
```

Desde otra terminal, consulta el estado de la API:

```sh
curl http://127.0.0.1:3001/health
```

La respuesta esperada es HTTP 200 con `{"status":"ok"}`. El servicio
escucha en la interfaz local y la ruta confirma que el proceso responde.

## Persistencia del catálogo

Con PostgreSQL 19.0, configura `DATABASE_URL` para una base de desarrollo
y aplica la migración una vez desde `apps/api`:

```sh
psql "${DATABASE_URL:?Configura la base de desarrollo}" -X -v ON_ERROR_STOP=1 --single-transaction -f src/database/migrations/001-catalog-products.sql
```

El repositorio de productos recibe una conexión y el identificador del negocio.
Antes de exponer rutas, la API deberá derivar ese identificador de una sesión
autorizada. La ruta de salud puede seguir ejecutándose sin una base.

`bun run test` ejecuta las pruebas unitarias. Para ejecutar la prueba de
integración, configura `POS_TEST_DATABASE_URL` con una base descartable y
ejecuta `bun run test:postgres`. El usuario de esa base debe poder crear
esquemas. La prueba crea un esquema propio, aplica la migración y elimina
ese esquema al finalizar.

Ejecuta `bun run test` desde `apps/api` para compilar y comprobar las reglas
del catálogo con el ejecutor de pruebas de Node.js.
