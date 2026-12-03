# 0026 · Operador global de plataforma

- Fecha: 2026-12-01.
- Rol: desarrollo de API.
- Rama: `feat/plataforma-operador`.
- Siguiente responsable: evaluación independiente.

La [migración 015](../apps/api/src/database/migrations/015-platform-operator.sql)
separa la cuenta global y sus sesiones de las membresías de negocio. El
operador se representa con ámbito `platform`. Su credencial usa el mismo
scrypt con sal aleatoria que las cuentas de personal y conserva su propio
almacenamiento. Las sesiones guardan solo el hash de tokens opacos con
prefijo exclusivo. Cada repositorio rechaza los tokens del otro ámbito.

## Aprovisionamiento explícito

Tras aplicar las migraciones, configura `POS_PLATFORM_OPERATOR_LOGIN` y
`POS_PLATFORM_OPERATOR_PASSWORD` en el `.env` local ignorado. Ejecuta desde
la raíz, sobre el proyecto Compose aprobado:

```powershell
docker compose run --rm --build platform-operator
```

Solo el servicio de perfil `operador` recibe esas variables. Repetir el
comando conserva la credencial original, aunque se cambien las variables.
Para rotar, mantén el login, actualiza la contraseña en el entorno local
y ejecuta:

```powershell
docker compose run --rm --build platform-operator node scripts/platform-operator.mjs --rotate
```

La rotación invalida las sesiones anteriores con el cambio de revisión.
El arranque normal funciona con las variables del operador vacías. Las
rutas HTTP, la interfaz y la gestión de negocios quedan pendientes.

Pasaron 38 pruebas unitarias y 15 integraciones PostgreSQL 19.0. La
verificación en Docker arrancó sin variables de operador y comprobó el
aprovisionamiento, la repetición y la rotación explícita con datos ficticios.
Se retiraron el proyecto y el volumen temporales.
