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
