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

Ejecuta `bun run test` desde `apps/api` para compilar y comprobar las reglas
del catálogo con el ejecutor de pruebas de Node.js.
