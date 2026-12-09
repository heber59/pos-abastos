# 0018 · Credenciales del personal por negocio

- Fecha: 2026-11-30.
- Rol: desarrollo de API.
- Rama: `feat/hu-03-credenciales-personal`.
- Historia: [HU-03](HU-03-seguimiento.md).
- Siguiente responsable: evaluación independiente.

La [migración 013](../apps/api/src/database/migrations/013-staff-credentials.sql)
vincula las credenciales con las membresías del negocio. El usuario de acceso
admite de 1 a 64 caracteres ASCII. Se quitan espacios exteriores y se
convierte a minúsculas antes de aplicar la unicidad por negocio. La contraseña
conserva sus espacios y se normaliza a Unicode NFC. Para un factor único se
requieren al menos 15 caracteres y se aceptan hasta 1.024 bytes.

Desde el 2026-12-09, las nuevas contraseñas de vendedores requieren al menos
seis caracteres, una mayúscula, un número y un carácter especial. La regla
de 15 caracteres sigue aplicando al aprovisionamiento inicial y las
credenciales existentes se siguen verificando con su hash.

El [hash](../apps/api/src/modules/staff/staff-password.ts) usa scrypt con
`N=32768`, `r=8`, `p=3`, sal aleatoria de 16 bytes y salida de 32 bytes.
La comparación usa `timingSafeEqual`. El acceso inválido devuelve el mismo
resultado y ejecuta una derivación incluso si el usuario no existe. Se
reutiliza la sesión opaca del [ADR 0016](0016-sesiones-personal.md).
[Node.js Crypto](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback)
[OWASP scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt)
[NIST 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)

## Aprovisionamiento inicial

El operador conecta con el rol PostgreSQL habilitado para aprovisionar.
Ese rol corresponde al acceso de base de datos. El administrador creado
recibe el rol administrador del negocio en el POS. La transacción guarda
membresía, credencial y auditoría. PostgreSQL registra el operador asociado
a la conexión y el instante del alta.

Tras aplicar las migraciones 006, 012 y 013, configura en el entorno los
parámetros de PostgreSQL para el destino aprobado. Desde `apps/api`:

```powershell
bun run build
node scripts/provision-initial-admin.mjs NEGOCIO USUARIO
```

Introduce la contraseña cuando la CLI la solicite. En una terminal la
entrada se oculta. La ejecución automatizada admite una línea por entrada
estándar desde el mecanismo autorizado para entregar secretos. La CLI
espera en los argumentos únicamente negocio y usuario.

El [servicio interno](../apps/api/src/modules/staff/postgres-staff-credentials.ts)
solo crea vendedores desde un principal administrador. Bloquea y revalida
su membresía dentro de la transacción y registra su identidad y el rol
asignado. Se mantienen pendientes las rutas públicas, el límite de intentos,
la definición de vigencia de sesión y las operaciones de recuperación.

## Verificación

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo. La compilación
aprobó 37 pruebas unitarias y pasaron 13 integraciones en PostgreSQL 19.0.
Con identidades ficticias se comprobó el alta inicial concurrente, la
unicidad por negocio, el acceso con sesión y rol actuales, el rechazo
de credenciales inválidas, el rechazo a vendedores y administradores
inactivos, y la ausencia de contraseña en las filas. Un fallo de auditoría
revirtió también la membresía y su credencial.

Se verificó la CLI mediante entrada estándar con una contraseña ficticia
generada para la prueba. El alta dejó un evento con el rol PostgreSQL
utilizado y el clúster temporal se detuvo al terminar.

### Evaluación independiente

El 2026-11-30 se revisó `9922a31` en una copia limpia. La instalación
congelada conservó el archivo de bloqueo y pasaron la compilación, 37
pruebas unitarias y 13 integraciones en PostgreSQL 19.0 local aislado.

Se comprobó el alta concurrente, el ámbito por negocio, los roles y la
reversión ante un fallo de auditoría. Por inspección se verificaron scrypt
y la comparación de tiempo constante. La CLI recibió una contraseña
ficticia aleatoria por entrada estándar y dejó un evento de alta con el
operador de base de datos y la credencial con sal de 16 bytes y hash de
32 bytes. El clúster se detuvo al terminar. Se aprueba el alcance interno
para revisión humana.
