# pos-abastos

## Arranque local

Para crear y editar productos con datos de ejemplo, sigue el
[arranque de la demo](#demo-local-del-catálogo).

Abre una terminal por aplicación. Instala primero las dependencias con
`bun install --frozen-lockfile` desde la carpeta de cada aplicación.

- **Frontend:** en `apps/web`, ejecuta `bun run dev` y abre
  [localhost:3000](http://127.0.0.1:3000).
- **Backend:** en `apps/api`, ejecuta `bun run build` y `bun run start`.
  Comprueba [la ruta de salud](http://127.0.0.1:3001/health).

La base visual y la ruta de salud pueden ejecutarse sin PostgreSQL.
Consulta las guías del [frontend](apps/web/README.md) y del
[backend](apps/api/README.md).

### Demo local del catálogo

Después de compilar la API, ejecuta estos comandos de PowerShell desde
`apps/api` para iniciar el modo demo en el puerto 3011:

```powershell
$env:POS_DEMO = '1'
bun run start
```

En otra terminal, desde `apps/web`, conecta la web local con esa API:

```powershell
$env:POS_DEMO_API_URL = 'http://127.0.0.1:3011'
bun run dev
```

Abre el [catálogo editable](http://127.0.0.1:3000/catalogo). Usa datos ficticios
en memoria que se reinician al detener la API.

POS Abastos busca que un negocio de abastos pueda registrar compras y ventas,
controlar existencias y consultar caja, cartera y utilidad desde sus equipos.
La primera entrega incluye la captura de ventas durante cortes de internet y su
sincronización al reconectar. La segunda contempla facturación electrónica,
previa aprobación del proveedor.

- [Historias de usuario](HU/README.md)
- [Flujo de trabajo de agentes](flow.md)
- [Reglas comunes para agentes](AGENTS.md)
- [Arquitectura](arquitectura.md)
- [Estructura de carpetas](estructura-carpetas.md)
- [Registro de decisiones y avances](adr/README.md)
- [Ejecutar la API en local](apps/api/README.md)
- [Ejecutar la web en local](apps/web/README.md)
