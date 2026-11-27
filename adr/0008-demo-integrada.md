# 0008 · Demostración integrada local

- **Fecha:** 2026-11-27.
- **Rol:** coordinación y desarrollo.
- **HU relacionadas:** HU-01, HU-02 y HU-03.

La demostración carga desde Next.js una respuesta HTTP de NestJS con ejemplos
de catálogo, compras, clientes y medios de pago. La API genera esas muestras
con las reglas de dominio existentes. Usa datos ficticios en memoria y la
activación explícita del modo demo en localhost.

El alcance es una consulta para mostrar avances. La persistencia PostgreSQL
se verifica mediante las pruebas de integración de la API. Las rutas
operativas, la gestión de sesiones y los flujos completos de cada historia
se entregan por separado.

## Arranque en PowerShell

Desde la raíz del repositorio, abre una terminal para la API:

```powershell
cd apps/api
bun install --frozen-lockfile
bun run build
$env:POS_DEMO = '1'
node dist/main.js
```

Desde otra terminal situada en la raíz, arranca la web:

```powershell
cd apps/web
bun install --frozen-lockfile
$env:POS_DEMO_API_URL = 'http://127.0.0.1:3011'
bun run dev --port 3010
```

Abre [la demo en el navegador](http://127.0.0.1:3010).

## Verificación

Desarrollo comprobó instalaciones congeladas, compilación de la API y 21
pruebas unitarias. La API respondió HTTP 200 en `/health` y `/demo/resumen`.
La web presentó un aviso cuando la API todavía no estaba disponible.

La evaluación independiente consultó ambas aplicaciones por HTTP. La API
devolvió 20.000 g de naranja, una compra de $80.000 con saldo de $50.000,
un cliente de muestra y el medio Efectivo. La web devolvió HTTP 200 y
mostró los cuatro elementos. Se revisaron también el acceso local,
la activación explícita y la exclusión de la ruta en producción en el código.
Las historias siguen abiertas para su implementación operativa.
