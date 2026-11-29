# Base web de POS Abastos

Requisitos: Node.js 26.13.1 (LTS) y Bun 1.4.5. Bun instala las dependencias
bloqueadas y Node ejecuta Next.js.

Desde la raíz del repositorio:

```sh
cd apps/web
bun install --frozen-lockfile
bun run build
bun run start
```

Abre [el sitio local](http://127.0.0.1:3000). Para desarrollo con recarga,
ejecuta `bun run dev` en lugar de la compilación y el arranque de producción.

Para revisar la apariencia, abre la página en una sesión de navegador nueva,
comprueba el modo del dispositivo, activa el otro modo desde la barra y
recarga. Comprueba que se conserva. Repite en un ancho de celular y usa
Tab y Enter para comprobar el botón con teclado.

## Abrir el catálogo editable

La portada de bienvenida aparece cuando la web se inicia sin una API de demo.
Para probar el catálogo, inicia primero la [API en modo demo](../api/README.md#modo-demo-local).
Si la web ya está ejecutándose, detén ese proceso y arráncalo en la misma
terminal donde configuras la variable. Desde `apps/web` en PowerShell:

```powershell
bun install --frozen-lockfile
$env:POS_DEMO_API_URL = 'http://127.0.0.1:3011'
bun run dev
```

Abre [localhost:3000/catalogo](http://127.0.0.1:3000/catalogo). Puedes listar,
buscar, crear y editar productos y sus formatos. La API demo conserva los
cambios en memoria hasta que se reinicia.

Consulta la [propuesta de inicio operativo](../../adr/0015-inicio-operativo.md)
para el menú y los formularios del primer cliente.
