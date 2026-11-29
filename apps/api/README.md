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

## Modo demo local

Desde `apps/api`, abre PowerShell y ejecuta:

```powershell
bun install --frozen-lockfile
bun run build
$env:POS_DEMO = '1'
bun run start
```

Comprueba el [catálogo de ejemplo](http://127.0.0.1:3011/demo/catalogo).
El proceso demo escucha en localhost, puerto 3011, y usa datos ficticios en
memoria. El arranque normal en 3001 expone `/health`. Los módulos de negocio
requieren rutas y una sesión autorizada para conectarse a la interfaz operativa.
Sigue con la [guía de la web](../web/README.md#abrir-el-catálogo-editable).

## Persistencia del catálogo

Con PostgreSQL 19.0, configura `DATABASE_URL` para una base de desarrollo
y aplica la primera migración una sola vez desde `apps/api`:

```sh
psql "${DATABASE_URL:?Configura la base de desarrollo}" -X -v ON_ERROR_STOP=1 --single-transaction -f src/database/migrations/001-catalog-products.sql
```

## Persistencia de clientes

Aplica esta migración una sola vez después de la del catálogo:

```sh
psql "${DATABASE_URL:?Configura la base de desarrollo}" -X -v ON_ERROR_STOP=1 --single-transaction -f src/database/migrations/002-customers.sql
```

Los repositorios de productos y clientes requieren una conexión y el
identificador del negocio.
Antes de exponer rutas, la API deberá derivar ese identificador de una sesión
autorizada. La ruta de salud puede seguir ejecutándose sin una base.

## Persistencia de la configuración de pagos

Aplica la migración 005 una sola vez desde `apps/api` en la base de desarrollo,
después de las migraciones anteriores que estén disponibles:

```sh
psql "${DATABASE_URL:?Configura la base de desarrollo}" -X -v ON_ERROR_STOP=1 --single-transaction -f src/database/migrations/005-payment-settings.sql
```

## Hora de registro de compras

Aplica `008-purchase-registration-time.sql` después de la migración 003,
dentro de una transacción. Las compras nuevas reciben el instante de
inserción de PostgreSQL. El repositorio devuelve `registeredAt` en ISO 8601
UTC con microsegundos, o `null` para registros anteriores a la migración.
La fecha operativa seleccionada sigue disponible como `purchase.date`.

## Pruebas

`bun run test` ejecuta las pruebas unitarias. Para ejecutar las pruebas de
integración, configura `POS_TEST_DATABASE_URL` con una base descartable y
ejecuta `bun run test:postgres`. El usuario de esa base debe poder crear
esquemas. Cada prueba crea un esquema propio, aplica su migración y elimina
ese esquema al finalizar.
