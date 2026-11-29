# 0016 · Sesiones revocables del personal

- Fecha: 2026-11-29.
- Rol: desarrollo de API.
- Rama: `feat/sesion-personal-servidor`.
- Historia: [HU-03](HU-03-seguimiento.md).
- Siguiente responsable: evaluación independiente.

El [repositorio de sesiones](../apps/api/src/modules/staff/postgres-staff-session-repository.ts)
genera un token opaco con 32 bytes aleatorios. Devuelve el token al emitir y
la [migración 012](../apps/api/src/database/migrations/012-staff-sessions.sql)
persiste solo su SHA-256, los identificadores de negocio y personal y las
fechas de emisión, vencimiento y revocación.

La emisión interna recibe una identidad ya comprobada. Requiere membresía
activa y un vencimiento futuro definido por el llamador. Al resolver, el
repositorio verifica el estado y el vencimiento con el reloj de PostgreSQL
y lee el rol vigente del mismo negocio. El token carece de información
de permisos. Una desactivación revoca las sesiones de esa membresía
dentro de la misma transacción, y el bloqueo compartido de emisión ordena
el resultado frente a una desactivación concurrente.

El mecanismo de acceso, la verificación inicial de identidad, el tiempo de
vigencia y las interfaces HTTP quedan para sus propios incrementos.

## Verificación

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo. Pasaron la
instalación congelada, la compilación, 37 pruebas unitarias y 12
integraciones con PostgreSQL 19.0. Se verificó la resolución desde una
conexión distinta a la emisora, vencimiento, revocación, rol y negocio,
hash sin token plano, y que la reactivación no revive sesiones anteriores.
La prueba ejercitó ambos órdenes entre una emisión y una desactivación
concurrentes. El clúster temporal se detuvo al terminar.

### Evaluación independiente

El 2026-11-29, una copia limpia de `88ac0d0` conservó el archivo de
bloqueo con la instalación congelada, compiló y pasó 37 pruebas unitarias
y 12 integraciones en PostgreSQL 19.0 local aislado. Se verificaron el
almacenamiento del hash, el vencimiento, la revocación, el rol vigente,
el ámbito por negocio y ambos órdenes entre emisión y desactivación.
Reactivar la membresía permite emitir sesiones nuevas y conserva la
revocación de las anteriores.

Una sesión ficticia vigente volvió a resolverse después de reiniciar
PostgreSQL. El token se mantuvo en memoria durante la comprobación y
el clúster se detuvo al terminar. La simulación de integración con
`20c5b2c` de Docker Compose pasó sin conflictos. Se aprueba el incremento
interno para revisión humana. El acceso inicial y las rutas siguen pendientes.
